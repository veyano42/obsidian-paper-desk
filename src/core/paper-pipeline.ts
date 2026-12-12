/* F1（导入论文 PDF）、F6（扫描补建）的纯逻辑。

   这里只做「文本 → 元数据 → 笔记内容」的推演，不碰 Obsidian、不碰文件系统：
   PDF 抽出来的文本、当前日期全部由参数注入，Obsidian 那边只剩一层薄胶水
   （src/features/import.ts）。0.9.0 起插件不再调任何模型：元数据只从文件名与
   正则线索（arXiv 页眉）得来，标题、作者、摘要由 Claude 按库里的《论文处理提示词》补。 */

import { safeTitle } from "./frontmatter.ts";
import { upsertOrderedSection } from "./sections.ts";

/** 元数据（0.9.0 起字段仍保留，供以后有模型时回填；插件自己只填得出 title / arxiv_id / source）。 */
export interface MetadataResult {
  title: string;
  authors: string[];
  year: number | null;
  abstract: string;
  abstract_zh: string;
  arxiv_id: string;
  doi: string;
  source: string;
  confidence: number;
}

// ── 小工具 ────────────────────────────────────────────────────────────

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function asTextList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => collapse(asText(v))).filter((v) => v !== "");
}

function asYear(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string") {
    const m = /\b(1[89]\d{2}|20\d{2}|21\d{2})\b/.exec(value);
    if (m) return Number(m[1]);
  }
  return null;
}

function asConfidence(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/** 去掉 `https://doi.org/`、`doi:` 之类的前缀，只留 `10.xxxx/yyyy`。 */
export function cleanDoi(raw: unknown): string {
  let s = asText(raw);
  s = s.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
  s = s.replace(/^doi\s*:\s*/i, "");
  return s.trim();
}

/** 去掉 `arXiv:` 前缀与首尾空白，只留 `9911.00002v2` 这样的编号。 */
export function cleanArxivId(raw: unknown): string {
  return asText(raw)
    .replace(/^arxiv\s*:\s*/i, "")
    .trim();
}

/** 去掉 arXiv 编号的版本后缀（`9911.00002v2` → `9911.00002`）。 */
export function arxivIdWithoutVersion(id: string): string {
  return id.replace(/v\d+$/i, "");
}

// ── 全大写标题还原 ────────────────────────────────────────────────────

/**
 * 长度 ≤ 4 的全大写词按缩写保留（PDF、RGB、SVG、CSV）。
 *
 * 但在整行排版成大写的标题里，短的普通英文词跟缩写长得一模一样，光看形状分不开：
 * 照规则 "FOR BRIDGING THE GAP" 会还原成 "FOR Bridging THE GAP"。所以这里列一份
 * 论文题名里常见的短词（虚词 + 常用实词），命中的一律当普通词处理。
 * 代价是「CORE」「SAFE」这类拿常用词当方法名的会被还原成 Core / Safe——
 * 这条只是模型没听话时的兜底，宁可把个别方法名写成正常大小写，也不要整句喊叫。
 */
const NOT_ACRONYM_WORDS = new Set(
  (
    "a an and are as at be been but by can did do for from had has have how in " +
    "into is it its may more most no nor not of off on once one only onto or " +
    "our out over per so than that the their them then there these they this " +
    "those to two up upon use used uses via vs was way we were what when which " +
    "who why will with you your " +
    "able ache aid aim aims all also any base bases best beta bias big bio body " +
    "both case cell chip code cold come cool core cost data deep does dual each " +
    "early easy edge ends even ever face fact fair fast few fine flat flow form " +
    "four free full game gap gaps gene goal gold good grid hand hard head heat " +
    "help here high hold hope huge idea if item join just keep key keys kind " +
    "know lack land last late law laws lead left less life like line link list " +
    "live load long look loop loss low made main make many map maps mask mass " +
    "mean meet mesh mind mini mode move much must name near need new next nine " +
    "node none note noun null off often okay old open pair part past path peak " +
    "pick plan play plot plus poor pose post pre push rank rate read real rely " +
    "rest rich rise risk road role room root rule safe same save scan seed seek " +
    "seen self sets set shot show side sign site size skin slow soft sole some " +
    "sort span spot star stay step stop sub such sure take talk task team tell " +
    "tend term test text thin thus tied time tiny tool top tour town tree true " +
    "tune turn twin type unit urge user vary vast very view vote wait wake walk " +
    "wall want warm wave ways weak wear week well wide wild wind wing wise wish " +
    "word work wrap year zero zone zoom"
  ).split(" ")
);

/** 只留字母并转小写，用来查表（"GAP," → "gap"）。 */
function letterKey(word: string): string {
  return (word.match(/\p{L}/gu) ?? []).join("").toLowerCase();
}

function isAllUpper(word: string): boolean {
  const letters = word.match(/\p{L}/gu) ?? [];
  return letters.length > 0 && letters.every((c) => c === c.toUpperCase() && c !== c.toLowerCase());
}

/** 单个词转标题式；`-`、`/`、`–` 分隔的每一节各自处理（MULTI-TASK → Multi-Task）。 */
function titleCaseWord(word: string): string {
  return word.replace(/[^\-/–—]+/g, (part) => {
    // 全大写的短词按缩写原样保留（常见普通短词除外）
    const key = letterKey(part);
    if (isAllUpper(part) && key.length <= 4 && !NOT_ACRONYM_WORDS.has(key)) return part;
    let seen = false;
    return part.replace(/\p{L}/gu, (ch) => {
      if (seen) return ch.toLowerCase();
      seen = true;
      return ch.toUpperCase();
    });
  });
}

/**
 * 会议 PDF 常把标题整行排成大写（ICLR 等），模型偶尔会照抄。这里做兜底：
 * 字母中大写占比 > 90% 且长度 > 12 时转成标题式，否则原样返回。
 *
 * 兜底而已——正解是 prompts/metadata.ts 里那条「不得照抄排版用的全大写」的指令，
 * 由模型给出 MossQuill 这种官方驼峰写法；纯函数拿不到这种知识，只能给 Mossquill。
 */
export function normalizeShoutingTitle(title: string): string {
  const s = (title ?? "").trim();
  if (s.length <= 12) return s;
  const letters = s.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return s;
  const upper = letters.filter((c) => c === c.toUpperCase() && c !== c.toLowerCase()).length;
  if (upper / letters.length <= 0.9) return s;

  // 冒号后的首词强制大写（缩写保留规则在这一位上让位于「首词大写」）
  let forceCap = true;
  return s
    .split(/(\s+)/)
    .map((token) => {
      if (token === "" || /^\s+$/.test(token)) return token;
      const cap = forceCap;
      forceCap = /[:：]$/.test(token);
      const out = titleCaseWord(token);
      return cap ? out.replace(/\p{L}/u, (c) => c.toUpperCase()) : out;
    })
    .join("");
}

// ── 元数据 ────────────────────────────────────────────────────────────

/** 首页页眉里的 arXiv 编号。 */
export const ARXIV_ID_RE = /arXiv\s*:\s*(\d{4}\.\d{4,5}(?:v\d+)?)/i;

export function sniffArxivId(text: string): string | null {
  const m = ARXIV_ID_RE.exec(text ?? "");
  return m ? m[1] : null;
}

export interface NormalizeMetadataOptions {
  /** 正则抓到的 arXiv id，优先级高于模型的输出 */
  arxivIdHint?: string | null;
  /** title 为空时的兜底（一般是 PDF 原文件名） */
  fallbackTitle: string;
}

/**
 * 把外部给的元数据归一成 MetadataResult：
 * 类型不对的字段一律退化为空，arXiv 正则优先，source 缺失时按 arXiv → DOI 推导。
 */
export function normalizeMetadata(raw: unknown, options: NormalizeMetadataOptions): MetadataResult {
  const obj = (raw !== null && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const title = normalizeShoutingTitle(
    collapse(asText(obj.title)) || collapse(options.fallbackTitle)
  );
  const hint = cleanArxivId(options.arxivIdHint ?? "");
  const arxivId = hint !== "" ? hint : cleanArxivId(obj.arxiv_id);
  const doi = cleanDoi(obj.doi);

  let source = asText(obj.source);
  if (source === "") {
    if (arxivId !== "") source = `https://arxiv.org/abs/${arxivIdWithoutVersion(arxivId)}`;
    else if (doi !== "") source = `https://doi.org/${doi}`;
  }

  return {
    title,
    authors: asTextList(obj.authors),
    year: asYear(obj.year),
    abstract: typeof obj.abstract === "string" ? obj.abstract.trim() : "",
    abstract_zh: typeof obj.abstract_zh === "string" ? obj.abstract_zh.trim() : "",
    arxiv_id: arxivId,
    doi,
    source,
    confidence: asConfidence(obj.confidence),
  };
}

/** 解析失败时的兜底元数据：只有标题（原文件名）与正则抓到的 arXiv id。 */
export function fallbackMetadata(fallbackTitle: string, arxivIdHint?: string | null): MetadataResult {
  return normalizeMetadata({}, { fallbackTitle, arxivIdHint });
}

// ── 笔记内容 ──────────────────────────────────────────────────────────

/** 模板读不到时的兜底：与 `$VAULT/Papers/template.md` 同样的内容（已去掉提示块）。 */
export const BUILTIN_TEMPLATE = `---
title:
short_title:
authors:
year:
venue:
doi:
arxiv_id:
source:
pdf:
added:
group:
series:
tags:
  - 论文
---

## 摘要
`;

/**
 * 剥掉模板里「建好笔记后，删掉这段提示」的 callout，frontmatter 与其余正文原样保留。
 * 匹配 `> [!note]` 那一行加上它后面所有以 `>` 开头的续行（整块引用，不能只删首行）。
 */
export function stripTemplateHint(template: string): string {
  const text = (template ?? "").replace(/\r\n/g, "\n");
  const cleaned = text.replace(/^>[ \t]?\[!\w+\][^\n]*(?:\n>[^\n]*)*\n?/gm, "");
  // callout 删掉后会留下连续空行，压成一个空行
  return cleaned.replace(/\n{3,}/g, "\n\n");
}

/** 摘要原文归一：去掉多余空行，一段一行（段间空一行，Obsidian 里才是独立段落）。 */
export function normalizeAbstract(raw: string): string {
  return (raw ?? "")
    .replace(/\r\n/g, "\n")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .join("\n\n");
}

/** `## 摘要` 里折叠英文原文的 callout 标题。 */
export const ABSTRACT_QUOTE_TITLE = "英文原文";

/** 把多段文本包成引用块：每段前缀 `> `，段间用只含 `>` 的行分隔。 */
export function toQuoteBlock(text: string): string {
  const body = normalizeAbstract(text);
  if (body === "") return "";
  return body
    .split("\n\n")
    .map((para) => `> ${para}`)
    .join("\n>\n");
}

/**
 * `## 摘要` 的正文：中文译文在前（分段），英文原文折叠进 `> [!quote]-` callout。
 * 没有译文时退化为只写英文原文；没有英文原文时只写译文；两者都空返回空串。
 */
export function buildAbstractSection(abstract: string, abstractZh: string = ""): string {
  const en = normalizeAbstract(abstract);
  const zh = normalizeAbstract(abstractZh);
  if (zh === "") return en;
  if (en === "") return zh;
  return `${zh}\n\n> [!quote]- ${ABSTRACT_QUOTE_TITLE}\n${toQuoteBlock(en)}`;
}

/** 把摘要写进 `## 摘要`；摘要为空时原样返回（不动模板）。 */
export function withAbstract(noteText: string, abstract: string, abstractZh: string = ""): string {
  const body = buildAbstractSection(abstract, abstractZh);
  if (body === "") return noteText;
  return upsertOrderedSection(noteText, "摘要", body, "replace");
}

export interface NotePlanInput {
  meta: MetadataResult;
  /** 导入日期 `YYYY-MM-DD` */
  today: string;
  /** 笔记文件夹（库内相对路径） */
  notesFolder: string;
  /** PDF 的库内路径：0.10.0 起固定为 `<资料文件夹>/<安全标题>/<安全标题>.pdf`，由调用方算好传入 */
  pdfPath: string;
  /** 模板全文（含 frontmatter）；空则用 BUILTIN_TEMPLATE */
  template?: string;
}

export interface NotePlan {
  /** 原始标题（保留原标点，写进 frontmatter.title） */
  title: string;
  /** 安全标题，文件名用 */
  safeName: string;
  /** 笔记的库内路径 */
  notePath: string;
  /** PDF 的库内路径 */
  pdfPath: string;
  /** 只填空字段用的 frontmatter（空值已剔除） */
  frontmatter: Record<string, unknown>;
  /** 新建笔记时的全文（frontmatter 模板 + `## 摘要` 已填） */
  noteText: string;
}

/** 元数据 + 设置 + 日期 → 安全标题、目标路径、frontmatter 对象、笔记正文。 */
export function buildNotePlan(input: NotePlanInput): NotePlan {
  const meta = input.meta;
  const title = collapse(meta.title);
  const safeName = safeTitle(title);
  const notesFolder = trimSlashes(input.notesFolder);
  const pdfPath = trimSlashes(input.pdfPath);

  const frontmatter: Record<string, unknown> = {};
  // 顺序与模板一致；空值不写（fillEmptyFrontmatter 也会跳过）
  if (title !== "") frontmatter.title = title;
  if (meta.authors.length > 0) frontmatter.authors = meta.authors;
  if (meta.year !== null) frontmatter.year = meta.year;
  if (meta.doi !== "") frontmatter.doi = meta.doi;
  if (meta.arxiv_id !== "") frontmatter.arxiv_id = meta.arxiv_id;
  if (meta.source !== "") frontmatter.source = meta.source;
  frontmatter.pdf = pdfPath;
  frontmatter.added = input.today;
  frontmatter.tags = ["论文"];

  const template = stripTemplateHint(
    input.template && input.template.trim() !== "" ? input.template : BUILTIN_TEMPLATE
  );

  return {
    title,
    safeName,
    notePath: `${notesFolder}/${safeName}.md`,
    pdfPath,
    frontmatter,
    noteText: withAbstract(template, meta.abstract, meta.abstract_zh),
  };
}

function trimSlashes(p: string): string {
  return (p ?? "").replace(/^\/+/, "").replace(/\/+$/, "");
}

/** 今天的日期字符串 `YYYY-MM-DD`（本地时区）。 */
export function todayStamp(now: Date = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// ── 只填空字段的合并（NotesService.fillEmptyFrontmatter 的纯函数版） ──

function isEmptyValue(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

export interface MergeResult {
  merged: Record<string, unknown>;
  /** 真正写进去的键 */
  written: string[];
}

/**
 * 已有笔记的合并语义：只填空字段，非空一律不动，用户自己加的字段（zotero_key 等）保留。
 * Obsidian 侧由 NotesService.fillEmptyFrontmatter 执行，这里是同语义的可测版本。
 */
export function fillEmptyFields(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): MergeResult {
  const merged: Record<string, unknown> = { ...existing };
  const written: string[] = [];
  for (const [key, value] of Object.entries(incoming)) {
    if (isEmptyValue(value)) continue;
    if (!isEmptyValue(merged[key])) continue;
    merged[key] = value;
    written.push(key);
  }
  return { merged, written };
}

// ── F6：扫描 PDF 文件夹 ───────────────────────────────────────────────

export interface NoteIndexEntry {
  /** 笔记文件名（不含扩展名） */
  basename: string;
  /** frontmatter 里的 pdf 字段（库内相对路径），没有则 null */
  pdfPath: string | null;
}

/** 这个 PDF 已经有笔记了吗？按安全标题同名、或任一笔记的 pdf 字段指向它来判断。 */
export function pdfHasNote(pdfPath: string, notes: NoteIndexEntry[]): boolean {
  const target = trimSlashes(pdfPath);
  const base = target.split("/").pop() ?? target;
  const stem = safeTitle(base.replace(/\.pdf$/i, ""));
  for (const note of notes) {
    if (note.pdfPath !== null && trimSlashes(note.pdfPath) === target) return true;
    if (stem !== "" && note.basename === stem) return true;
  }
  return false;
}

/** 挑出还没有笔记的 PDF（保持输入顺序）。 */
export function pdfsMissingNotes(pdfPaths: string[], notes: NoteIndexEntry[]): string[] {
  return pdfPaths.filter((p) => !pdfHasNote(p, notes));
}

// ── F2：发表信息 ──────────────────────────────────────────────────────
