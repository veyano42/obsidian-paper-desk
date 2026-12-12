/* 翻译 / 概括的原文预处理：段落切分、图表占位符插入、参考文献剥离、按章节分块、
   拼接后的软校验、缓存键。零 Obsidian、零 pdf.js 依赖，可用 node 直接测。

   类型故意写成结构化的最小接口（SourceDoc / SourcePage / SourceFigure），
   PdfDoc / PdfPage / FigureRegion 结构上兼容，直接传进来即可，
   本文件因此不需要 import services/pdf.ts。 */

import {
  buildWordSet,
  isParagraphBreak,
  joinHyphenated,
  median,
  parseCaptionLabel,
  type HyphenVocabulary,
} from "./pdf-layout.ts";
import type { Box, TextLine } from "./pdf-layout.ts";

// ── 结构化输入（与 services/pdf.ts 的 PdfDoc / FigureRegion 结构兼容）──────

export interface SourcePage {
  /** 1 起 */
  index: number;
  width: number;
  height: number;
  /** 已按栏与 y 排好序 */
  lines: TextLine[];
  twoColumn: boolean;
}

export interface SourceDoc {
  pageCount: number;
  pages: SourcePage[];
}

export interface SourceFigure {
  review?: "unreviewed" | "verified";
  /** 1 起 */
  page: number;
  bbox: Box;
  kind: "figure" | "table";
  caption?: string;
  label?: string;
}

// ── 段落切分（带行号，便于按行插入占位符）────────────────────────────────

export interface ParagraphSpan {
  text: string;
  /** 起始行号（含） */
  start: number;
  /** 结束行号（不含） */
  end: number;
}

/**
 * 与 pdf-layout 的 `linesToParagraphs` 同一套断段规则，但额外返回每段覆盖的行号区间。
 * 占位符要插在「图注所在段落之前」，没有行号就无从下手。
 */
export function paragraphSpans(lines: TextLine[], vocabulary?: HyphenVocabulary): ParagraphSpan[] {
  if (lines.length === 0) return [];
  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].column !== lines[i - 1].column) continue;
    const g = lines[i - 1].y - lines[i].y;
    if (g > 0 && g < 60) gaps.push(g);
  }
  const leading = median(gaps) || median(lines.map((l) => l.fontSize)) * 1.2 || 12;
  const columnWidth = median(lines.map((l) => l.x1 - l.x0)) * 1.35 || 1;

  const out: ParagraphSpan[] = [];
  let current = "";
  let start = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (current === "") {
      current = line.text;
      start = i;
    } else {
      const joined = joinHyphenated(current, line.text, vocabulary);
      current = joined !== null ? joined : current + " " + line.text;
    }
    const next = lines[i + 1];
    if (!next || isParagraphBreak(line, next, leading, columnWidth)) {
      const text = current.trim();
      if (text !== "") out.push({ text, start, end: i + 1 });
      current = "";
    }
  }
  if (current.trim() !== "") out.push({ text: current.trim(), start, end: lines.length });
  return out;
}

// ── 图表锚点 ──────────────────────────────────────────────────────────

function normalize(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** 图区在哪一栏。通栏图（宽度超过页宽 60%）当作左栏，跟它在版面上的阅读顺序一致。 */
export function regionColumn(fig: SourceFigure, page: SourcePage): number {
  if (!page.twoColumn) return 0;
  const width = fig.bbox.x1 - fig.bbox.x0;
  if (width > page.width * 0.6) return 0;
  return (fig.bbox.x0 + fig.bbox.x1) / 2 > page.width / 2 ? 1 : 0;
}

/**
 * 图注原文对应的行号。detectFigures 只给了图注文本，这里按「行首能解析出 Figure/Table 编号
 * 且是图注文本的前缀」反查行号，取几何上离图区最近的一条。找不到返回 null。
 */
export function captionLineIndex(fig: SourceFigure, page: SourcePage): number | null {
  if (!fig.caption) return null;
  const caption = normalize(fig.caption);
  let best: number | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < page.lines.length; i++) {
    const text = normalize(page.lines[i].text);
    if (text.length < 4) continue;
    if (parseCaptionLabel(text) === null) continue;
    // 图注可能跨行且合并过连字符，只比对首行的前缀（末字符可能被并掉）
    const head = text.slice(0, Math.max(4, Math.min(text.length - 1, 24)));
    if (!caption.startsWith(head)) continue;
    const line = page.lines[i];
    const distance = Math.min(Math.abs(line.y - fig.bbox.y0), Math.abs(line.y - fig.bbox.y1));
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  return best;
}

/**
 * 没有图注时的退化锚点：按阅读顺序（先栏后 y 降序）找第一条排在图区之后的行，
 * 占位符就插在它前面。全页都在图区之前则返回行数（插到页尾）。
 */
export function geometricAnchor(fig: SourceFigure, page: SourcePage): number {
  const column = regionColumn(fig, page);
  for (let i = 0; i < page.lines.length; i++) {
    const l = page.lines[i];
    if (l.column > column) return i;
    if (l.column === column && l.y < fig.bbox.y0) return i;
  }
  return page.lines.length;
}

/** 图表在页内文本流里的插入行号 */
export function figureAnchor(fig: SourceFigure, page: SourcePage): number {
  const byCaption = captionLineIndex(fig, page);
  return byCaption !== null ? byCaption : geometricAnchor(fig, page);
}

// ── 参考文献剥离 ───────────────────────────────────────────────────────

// 尾部用 `(?![A-Za-z])` 而不是 `\b`：中文标题「参考文献」后面接结尾时 `\b` 不成立
const REFERENCE_HEAD = /^(?:\d+\.?\s+)?(References|Bibliography|REFERENCES|BIBLIOGRAPHY|参考文献)(?![A-Za-z])/;
const APPENDIX_HEAD = /^(?:\d+\.?\s+)?(Appendix|APPENDIX|Appendices|Supplementary|SUPPLEMENTARY|附录)(?![A-Za-z])/;

/** 这一段是不是参考文献列表的开头（标题独占一段，或标题被排版粘上了第一条文献）。 */
export function isReferencesStart(paragraph: string): boolean {
  const t = paragraph.trim();
  const m = REFERENCE_HEAD.exec(t);
  if (!m) return false;
  const rest = t.slice(m[0].length).trim();
  if (rest === "") return true;
  // 「References [1] Quill…」「References Quill, Y., …」这种被粘上第一条的形态
  return /^[[\d]/.test(rest) || /^[A-Z][A-Za-z'`’-]+,\s/.test(rest);
}

/* ICLR / NeurIPS 版式的附录不写 "Appendix"，标题是字母编号的裸标题：
   `A RELATED WORK`、`A.1 Datasets`、`B EXPERIMENTAL DETAILS`。只认 APPENDIX_HEAD 的话，
   参考文献之后的整个附录都会被当成参考文献剥掉（样例 A 实测：附录整段没进翻译）。

   这一层拿到的只有段落文本，没有字号，所以「是不是标题行」按两种形态分开判：
   - 带 `.数字` 的（`A.1 Datasets`、`B.2.1 Setup`）编号本身足够特异，标题文本大小写不限；
   - 裸字母的（`A RELATED WORK`）必须整行大写才算。否则参考文献里 `A Dune, N Vale …`
     这种省略缩写点的条目会被当成附录起点，剩下的文献全跟着漏进译文。
     `A. Vell, …` 这种带点的形态本来就匹配不上：点后面要求跟数字。 */
const APPENDIX_LETTER_NUMBERED = /^[A-Z](?:\.\d+)+\.?\s+\S/;
const APPENDIX_LETTER_BARE = /^[A-Z]\s+(\S.*)$/;

/** 这一段是不是字母编号的裸附录标题（`A RELATED WORK` / `A.1 Datasets`）。 */
export function isLetteredAppendixStart(paragraph: string): boolean {
  const t = paragraph.trim();
  if (t.length === 0 || t.length > 120) return false;
  if (APPENDIX_LETTER_NUMBERED.test(t)) return true;
  const m = APPENDIX_LETTER_BARE.exec(t);
  if (!m) return false;
  const rest = m[1];
  return /[A-Z]/.test(rest) && !/[a-z]/.test(rest); // 全大写特征
}

/** 这一段是不是附录标题。参考文献之后还有附录时，附录要留下来继续翻译（REPORT §7.5）。 */
export function isAppendixStart(paragraph: string): boolean {
  const t = paragraph.trim();
  if (t.length > 120) return false;
  return APPENDIX_HEAD.test(t) || isLetteredAppendixStart(t);
}

export interface ReferenceRange {
  /** 参考文献段起点（含） */
  start: number;
  /** 终点（不含）：其后的附录不算参考文献 */
  end: number;
}

/**
 * 在段落数组里定位参考文献区间。取**最后一个** References/Bibliography 标题
 * （正文里的 "References" 交叉引用一般在前面），到其后第一个附录标题为止。
 * 只在文档后半段找，避免误伤前言里的同名词。
 */
export function findReferenceRange(paragraphs: string[]): ReferenceRange | null {
  const floor = Math.floor(paragraphs.length * 0.3);
  let start = -1;
  for (let i = paragraphs.length - 1; i >= floor; i--) {
    if (isReferencesStart(paragraphs[i])) {
      start = i;
      break;
    }
  }
  if (start < 0) return null;
  let end = paragraphs.length;
  for (let i = start + 1; i < paragraphs.length; i++) {
    if (isAppendixStart(paragraphs[i])) {
      end = i;
      break;
    }
  }
  return { start, end };
}

export interface SplitReferences {
  /** 去掉参考文献后的正文（附录保留） */
  body: string;
  /** 参考文献原文，没有则空串 */
  references: string;
}

/** 对已经拼好的纯文本剥参考文献（F4 用；F3 走 buildTranslationSource）。 */
export function splitReferences(text: string): SplitReferences {
  const paragraphs = text.split(/\n{2,}/);
  const range = findReferenceRange(paragraphs);
  if (!range) return { body: text.trim(), references: "" };
  const body = [...paragraphs.slice(0, range.start), ...paragraphs.slice(range.end)];
  const references = paragraphs.slice(range.start, range.end);
  return { body: body.join("\n\n").trim(), references: references.join("\n\n").trim() };
}

// ── 翻译原文的组装 ─────────────────────────────────────────────────────

export interface PlacedFigure {
  /** 占位符编号，1 起，按在正文里出现的顺序 */
  n: number;
  figure: SourceFigure;
}

export interface TranslationSource {
  /** 含 `[[FIGURE:N]]` 占位符、已剥掉参考文献的正文 */
  text: string;
  /** 参考文献原文 */
  references: string;
  /** 真正进入正文的图表，按 n 升序 */
  figures: PlacedFigure[];
  /** 正文段落数（不含占位符） */
  paragraphCount: number;
  /** 落在参考文献段里、因此被丢弃的图表数 */
  droppedFigures: number;
}

type Block =
  | { kind: "text"; text: string }
  | { kind: "figure"; figure: SourceFigure }
  | { kind: "marker"; text: string };

export interface BuildSourceOptions {
  /** 每页开头插一行 `=== Page N ===`（N 是 PDF 物理页码），给 Claude 标 `(p.N)` 用；不计入段落数 */
  pageMarkers?: boolean;
}

/**
 * 把 PdfDoc + 检测到的图表拼成带占位符的原文（供翻译素材用）：
 * 1. 每页按段落切开，图表占位符插在图注所在段落之前（无图注则按阅读顺序插在图区之后）；
 * 2. 剥掉参考文献列表（其后的附录保留）；
 * 3. 幸存的占位符从 1 起连续编号——编号即 PNG 文件名里的 N。
 */
export function buildTranslationSource(
  doc: SourceDoc,
  figures: SourceFigure[],
  options: BuildSourceOptions = {}
): TranslationSource {
  const blocks: Block[] = [];
  // 连字符断词的判据要看全文：一个词只在某一页断行，判据仍能在别的页找到它
  const vocabulary = buildWordSet(doc.pages.flatMap((p) => p.lines.map((l) => l.text)));
  for (const page of doc.pages) {
    if (options.pageMarkers) blocks.push({ kind: "marker", text: `=== Page ${page.index} ===` });
    const spans = paragraphSpans(page.lines, vocabulary);
    const anchors = figures
      .filter((f) => f.page === page.index)
      .map((figure) => ({ index: figureAnchor(figure, page), figure }))
      .sort((a, b) => a.index - b.index);
    let ai = 0;
    for (const span of spans) {
      while (ai < anchors.length && anchors[ai].index < span.end) {
        blocks.push({ kind: "figure", figure: anchors[ai].figure });
        ai++;
      }
      blocks.push({ kind: "text", text: span.text });
    }
    while (ai < anchors.length) {
      blocks.push({ kind: "figure", figure: anchors[ai].figure });
      ai++;
    }
  }

  const strings = blocks.map((b) => (b.kind === "text" ? b.text : ""));  // 页标记与图表都不参与参考文献判定
  const range = findReferenceRange(strings);
  const body = range ? [...blocks.slice(0, range.start), ...blocks.slice(range.end)] : blocks;
  const refBlocks = range ? blocks.slice(range.start, range.end) : [];
  const droppedFigures = refBlocks.filter((b) => b.kind === "figure").length;

  const placed: PlacedFigure[] = [];
  const pieces: string[] = [];
  let paragraphCount = 0;
  for (const b of body) {
    if (b.kind === "figure") {
      const n = placed.length + 1;
      placed.push({ n, figure: b.figure });
      pieces.push(`[[FIGURE:${n}]]`);
    } else if (b.kind === "marker") {
      pieces.push(b.text);
    } else {
      paragraphCount++;
      pieces.push(b.text);
    }
  }

  return {
    text: pieces.join("\n\n").trim(),
    references: refBlocks
      .filter((b): b is { kind: "text"; text: string } => b.kind === "text")
      .map((b) => b.text)
      .join("\n\n")
      .trim(),
    figures: placed,
    paragraphCount,
    droppedFigures,
  };
}

// ── 分块 ──────────────────────────────────────────────────────────────

const NUMBERED_HEAD = /^(\d+)\.?\s+[A-Za-z]/;
const SUB_HEAD = /^\d+(?:\.\d+)+\.?\s+[A-Za-z]/;
const APPENDIX_SUB_HEAD = /^[A-Z]\.\d+\.?\s+[A-Za-z]/;
const NAMED_HEAD =
  /^(Abstract|Introduction|Background|Related Work|Method|Methods|Methodology|Experiments?|Results?|Discussion|Conclusions?|Limitations?|Broader Impact|Acknowledg(?:e?ments?)|Appendix|Appendices|Data availability|Declaration|CRediT|Ethics)\b/i;

/** 一级章节标题（切块只在这些边界上断开） */
export function isTopSectionHeading(paragraph: string): boolean {
  const t = paragraph.trim();
  if (t.length === 0 || t.length > 120) return false;
  // `A.1 Datasets` 是附录里的二级标题，跟 `2.1 Method` 一样不作为切块边界
  if (SUB_HEAD.test(t) || APPENDIX_SUB_HEAD.test(t)) return false;
  return NUMBERED_HEAD.test(t) || NAMED_HEAD.test(t) || isAppendixStart(t);
}

/** 任意层级的标题（用来取「上一块最后一个标题」） */
export function isAnyHeading(paragraph: string): boolean {
  const t = paragraph.trim();
  if (t.length === 0 || t.length > 120) return false;
  return (
    NUMBERED_HEAD.test(t) ||
    SUB_HEAD.test(t) ||
    APPENDIX_SUB_HEAD.test(t) ||
    NAMED_HEAD.test(t) ||
    isLetteredAppendixStart(t)
  );
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** 文本里出现的占位符编号，按出现顺序 */
export function placeholdersIn(text: string): number[] {
  return [...text.matchAll(/\[\[FIGURE:(\d+)\]\]/g)].map((m) => Number(m[1]));
}

/** 非空段落数（占位符不计） */
export function countParagraphs(text: string): number {
  return text
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter((s) => s !== "" && !/^\[\[FIGURE:\d+\]\]$/.test(s)).length;
}

const CJK_RE = /[㐀-鿿豈-﫿]/g;

/**
 * 是不是一段「实打实的正文」。
 *
 * PDF 文本层抽出来的段落里混着大量碎片：页眉页脚、栏号、公式被拆开的残行、
 * 上标数字、脚注编号——它们在译文里会被正确丢弃或并进相邻段落，
 * 于是「原文段落数 vs 译文段落数」的裸计数天然差得很远（样例 B 实测 331 vs 162）。
 * 这里按体量过掉碎片：英文按空白词数 ≥ 10，中文按汉字数 ≥ 20。标题与占位符另计。
 */
export function isSubstantialParagraph(paragraph: string): boolean {
  const t = paragraph.trim();
  if (t === "" || /^\[\[FIGURE:\d+\]\]$/.test(t)) return false;
  if (/^#{1,6}\s/.test(t)) return false;
  const cjk = (t.match(CJK_RE) ?? []).length;
  return t.split(/\s+/).filter(Boolean).length >= 10 || cjk >= 20;
}

export function countSubstantialParagraphs(text: string): number {
  return text.split(/\n{2,}/).filter(isSubstantialParagraph).length;
}

export interface SourceChunk {
  /** 1 起 */
  index: number;
  text: string;
  words: number;
  /** 本块里出现的全部标题（原文） */
  headings: string[];
  /** 本块最后一个标题；下一块的 previousHeading 就用它（REPORT §7.1） */
  lastHeading: string | null;
  /** 本块里的占位符编号，按出现顺序 */
  placeholders: number[];
}

/**
 * 按一级章节边界切块，累积到 maxWords 就断开。
 * 优先「整章不切开」而不是「凑满 maxWords」（REPORT §8）：单章超限时也不从中间劈开。
 */
export function splitIntoChunks(text: string, maxWords = 6000): SourceChunk[] {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter((p) => p !== "");
  if (paragraphs.length === 0) return [];

  // 先按一级章节聚成若干「节块」
  const sections: string[][] = [];
  let current: string[] = [];
  for (const p of paragraphs) {
    if (isTopSectionHeading(p) && current.length > 0) {
      sections.push(current);
      current = [];
    }
    current.push(p);
  }
  if (current.length > 0) sections.push(current);

  const chunks: SourceChunk[] = [];
  let buffer: string[] = [];
  let words = 0;
  const flush = (): void => {
    if (buffer.length === 0) return;
    const body = buffer.join("\n\n");
    const headings = buffer.filter(isAnyHeading);
    chunks.push({
      index: chunks.length + 1,
      text: body,
      words: countWords(body),
      headings,
      lastHeading: headings.length > 0 ? headings[headings.length - 1] : null,
      placeholders: placeholdersIn(body),
    });
    buffer = [];
    words = 0;
  };

  for (const section of sections) {
    const sectionWords = countWords(section.join(" "));
    if (words > 0 && words + sectionWords > maxWords) flush();
    buffer.push(...section);
    words += sectionWords;
  }
  flush();
  return chunks;
}

// ── 拼接与软校验 ───────────────────────────────────────────────────────

/** 提示词要求译文末尾只写一行 `### References`；插件自己追加原文，所以先摘掉它。 */
export function stripTrailingReferencesHeading(markdown: string): string {
  return markdown.replace(/\n*^#{1,6}\s*(References|Bibliography|参考文献)\s*$\s*$/im, "\n").trimEnd();
}

// ── 标题降级──────────────────────────────────────────────

const HEADING_RE = /^(#{1,6})([ \t]+)(\S.*)$/;

/**
 * 译文要整段塞进论文笔记的 `## 中文译文` 小节，所以内部标题一律不能到 `##`。
 *
 * 提示词已经要求「一级章节用 `###`」，这里是拼接层的兜底与强制：
 * 1. 开头那条 `# 论文题名`（模型偶尔还是会写）直接删掉——笔记本身已经是这篇论文；
 * 2. 剩下的标题整体平移，让最浅的一层正好落在 `minLevel`（默认 3）。
 *    整体平移而不是逐条钳到 3，是为了保住章节之间的相对层级；
 * 3. 平移完再兜一次底：万一还有 `#` / `##`（层级本来就跨了六级之类），逐条钳到 minLevel。
 *
 * `dropLeadingTitle: false` 关掉第 1 步：问答的回答只是要整体降级，
 * 开头万一是个 `# 小标题` 也是正文内容，不能吞掉。
 */
export function demoteHeadings(markdown: string, minLevel = 3, dropLeadingTitle = true): string {
  const lines = markdown.split("\n");

  // 1. 删掉开头的 `# 题名`：必须是全文第一个标题，否则不动
  let inFence = false;
  for (let i = 0; dropLeadingTitle && i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) inFence = !inFence;
    if (inFence) continue;
    const m = HEADING_RE.exec(lines[i]);
    if (!m) continue;
    if (m[1].length === 1) {
      lines.splice(i, lines[i + 1]?.trim() === "" ? 2 : 1);
    }
    break;
  }

  // 2. 整体平移
  inFence = false;
  let min = 7;
  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const m = HEADING_RE.exec(line);
    if (m) min = Math.min(min, m[1].length);
  }
  const shift = min <= 6 ? Math.max(0, minLevel - min) : 0;

  inFence = false;
  return lines
    .map((line) => {
      if (/^\s*```/.test(line)) inFence = !inFence;
      if (inFence) return line;
      const m = HEADING_RE.exec(line);
      if (!m) return line;
      const level = Math.min(6, Math.max(minLevel, m[1].length + shift));
      return "#".repeat(level) + m[2] + m[3];
    })
    .join("\n");
}

/** 译文里还有没有与笔记小节同级（或更高）的标题？正常应为空。 */
export function tooShallowHeadings(markdown: string, minLevel = 3): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const m = HEADING_RE.exec(line);
    if (m && m[1].length < minLevel) out.push(line.trim());
  }
  return out;
}

/** 去掉模型偶尔套在整篇外面的代码围栏 */
export function stripOuterFence(markdown: string): string {
  const t = markdown.trim();
  const m = /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/.exec(t);
  return m ? m[1].trim() : t;
}

export function joinChunks(parts: string[]): string {
  return parts
    .map((p) => stripOuterFence(p))
    .filter((p) => p !== "")
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface TranslationCheck {
  sourceParagraphs: number;
  translatedParagraphs: number;
  /** 过掉抽取碎片之后的「实打实正文段落」数，比裸计数可比得多 */
  substantialSource: number;
  substantialTranslated: number;
  /** |译-原| / 原（按实质段落算），0.15 以上要在 Notice 里提醒 */
  paragraphDelta: number;
  sourceHeadings: number;
  /** 译文里各级标题的条数。0.2.0 起译文最浅只能到 `###`。 */
  headingCounts: { h1: number; h2: number; h3: number; h4: number };
  /** 比 `###` 还浅的标题（正常应为空数组） */
  tooShallowHeadings: string[];
  sourcePlaceholders: number[];
  translatedPlaceholders: number[];
  /** 占位符集合与顺序完全一致 */
  placeholdersOk: boolean;
  /** 译文里缺掉的占位符编号 */
  missingPlaceholders: number[];
  /** 译文里凭空多出来的占位符编号 */
  extraPlaceholders: number[];
}

/** 软校验：段落数、占位符数量与顺序、标题数。 */
export function checkTranslation(source: string, translated: string): TranslationCheck {
  const sourceParagraphs = countParagraphs(source);
  const translatedParagraphs = countParagraphs(translated);
  const substantialSource = countSubstantialParagraphs(source);
  const substantialTranslated = countSubstantialParagraphs(translated);
  const sourcePlaceholders = placeholdersIn(source);
  const translatedPlaceholders = placeholdersIn(translated);
  const sourceSet = new Set(sourcePlaceholders);
  const translatedSet = new Set(translatedPlaceholders);
  const headingLines = translated.split("\n").filter((l) => /^#{1,6}\s+\S/.test(l));
  return {
    sourceParagraphs,
    translatedParagraphs,
    substantialSource,
    substantialTranslated,
    paragraphDelta:
      substantialSource === 0
        ? 0
        : Math.abs(substantialTranslated - substantialSource) / substantialSource,
    sourceHeadings: source.split(/\n{2,}/).map((p) => p.trim()).filter(isAnyHeading).length,
    headingCounts: {
      h1: headingLines.filter((l) => /^#\s/.test(l)).length,
      h2: headingLines.filter((l) => /^##\s/.test(l)).length,
      h3: headingLines.filter((l) => /^###\s/.test(l)).length,
      h4: headingLines.filter((l) => /^####\s/.test(l)).length,
    },
    tooShallowHeadings: tooShallowHeadings(translated),
    sourcePlaceholders,
    translatedPlaceholders,
    placeholdersOk:
      sourcePlaceholders.length === translatedPlaceholders.length &&
      sourcePlaceholders.every((n, i) => translatedPlaceholders[i] === n),
    missingPlaceholders: sourcePlaceholders.filter((n) => !translatedSet.has(n)),
    extraPlaceholders: translatedPlaceholders.filter((n) => !sourceSet.has(n)),
  };
}

// ── 缓存键 ────────────────────────────────────────────────────────────

function fnv1a(text: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i) & 0xff;
    h = Math.imul(h, 0x01000193) >>> 0;
    if (text.charCodeAt(i) > 0xff) {
      h ^= (text.charCodeAt(i) >> 8) & 0xff;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  }
  return h >>> 0;
}

/**
 * 原文块的缓存键：同一块原文重跑时命中缓存直接复用译文。
 * 不用 node crypto——core 要能在任何环境里跑。双 seed FNV-1a，16 位十六进制。
 */
export function hashText(text: string): string {
  const a = fnv1a(text, 0x811c9dc5);
  const b = fnv1a(text, 0x9e3779b1);
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}
