/* 论文管理界面的纯逻辑：行数据组装、搜索过滤、排序、徽章判定、作者缩写。

   零 Obsidian 依赖：视图层只负责从 metadataCache 里取 frontmatter 与 headings，
   拼成 PaperRowInput 丢进来，剩下的判断全在这里，可以被 node --test 直接跑
   （tests/manager-model.test.ts）。改判据先改这里、先补单测。 */

/** 0.2.0 之前独立译文笔记的文件名后缀（现在译文并进论文笔记，只为兼容旧文件保留）。 */
export const TRANSLATION_SUFFIX = " 中文翻译";

/** 产物小节 / 属性的名字，徽章按它们判定。 */
export const TRANSLATION_HEADING = "中文译文";
export const SUMMARY_HEADING = "章节概括";
export const EXPLAIN_HEADING = "讲解";
export const QA_HEADING = "问答";
export const THREAD_FIELD = "codex_thread";
/** 分组属性（0.4.0，用户确认）：一篇论文只属于一个分组，空 / 缺失 = 未分组 */
export const GROUP_FIELD = "group";
/** 仅用于浏览；正式题名、文件名与路径仍使用 title。 */
export const SHORT_TITLE_FIELD = "short_title";
/** 分组内的第二层（0.21.0）：单值字符串，只在所属分组里有意义；空 / 缺失 = 未分系列 */
export const SERIES_FIELD = "series";

export function normalizeShortTitle(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/** 可排序的列（0.7.0 起与列头一一对应）。 */
export type SortKey = "title" | "authors" | "venue" | "year" | "group" | "added";

export interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

/** 默认按加入日期倒序。 */
export const DEFAULT_SORT: SortState = { key: "added", dir: "desc" };

/** 点列头默认用哪个方向：日期与年份先看新的，文字先看 A→Z。 */
const DESC_FIRST: ReadonlySet<SortKey> = new Set<SortKey>(["added", "year"]);

export interface HeadingLike {
  level: number;
  heading: string;
}

export interface PaperRowInput {
  /** 库内相对路径 */
  path: string;
  /** 不带扩展名的文件名 */
  basename: string;
  /** metadataCache 的 frontmatter，没有就传 {} */
  frontmatter: Record<string, unknown>;
  /** metadataCache 的 headings，没有就传 [] */
  headings: HeadingLike[];
  /** 库里存在同名的旧独立译文笔记（`<basename> 中文翻译.md`）→ 也算有译文 */
  hasLegacyTranslation?: boolean;
}

export interface PaperBadges {
  /** 笔记里有 `## 中文译文`，或存在旧的独立译文笔记 */
  translated: boolean;
  /** 笔记里有 `## 章节概括` */
  summarized: boolean;
  /** 笔记里有 `## 讲解`（0.8.0） */
  explained: boolean;
  /** 笔记里有 `## 问答` 小节，或 frontmatter 里有 codex_thread（0.6.0） */
  qa: boolean;
  /** 译文来自旧的独立文件而不是本笔记的小节（悬停提示里说明） */
  legacyTranslation: boolean;
}

export interface PaperRow {
  path: string;
  basename: string;
  title: string;
  shortTitle: string;
  displayTitle: string;
  authors: string[];
  /** 「第一作者 等 N 人」 */
  authorLabel: string;
  year: number | null;
  venue: string;
  added: string;
  pdfPath: string | null;
  /** 分组名，空串 = 未分组 */
  group: string;
  /** 分组内的系列名，空串 = 未分系列 */
  series: string;
  badges: PaperBadges;
  /** 预先拼好的小写搜索串（简称 + 正式题名 + 作者 + venue） */
  search: string;
}

export interface FilterOptions {
  /** 搜索词，空串 = 不过滤 */
  query?: string;
  /** 分组：undefined / null = 全部，"" = 未分组，其他 = 该分组 */
  group?: string | null;
}

// ── frontmatter 取值 ────────────────────────────────────────────────────

/** frontmatter 里什么都可能出现（数字、日期、null），一律归一成 trim 过的字符串。 */
function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return "";
}

function asYear(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "string") {
    const m = /\d{3,4}/.exec(value);
    if (m) return Number(m[0]);
  }
  if (value instanceof Date) return value.getUTCFullYear();
  return null;
}

/**
 * authors 规范是列表，但旧笔记里常写成一行字符串。
 * 顿号、逗号、分号、` and ` 都当分隔符切开，空项丢掉。
 */
export function normalizeAuthors(value: unknown): string[] {
  const out: string[] = [];
  const push = (raw: unknown): void => {
    const text = asText(raw);
    if (text === "") return;
    for (const part of text.split(/[、,;；]|\band\b/i)) {
      const one = part.trim();
      if (one !== "") out.push(one);
    }
  };
  if (Array.isArray(value)) for (const item of value) push(item);
  else push(value);
  return out;
}

/** 作者列缩写：0 人空串，1 人写全名，多人写「第一作者 等 N 人」（N 是总人数）。 */
export function abbreviateAuthors(authors: string[]): string {
  if (authors.length === 0) return "";
  if (authors.length === 1) return authors[0];
  return `${authors[0]} 等 ${authors.length} 人`;
}

// ── 徽章 ────────────────────────────────────────────────────────────────

/** 笔记里有没有这个小节。层级不卡死：正文里手写成 `###` 也认，判据是标题文字。 */
function hasHeading(headings: HeadingLike[], name: string): boolean {
  return headings.some((h) => typeof h.heading === "string" && h.heading.trim() === name);
}

export function detectBadges(input: PaperRowInput): PaperBadges {
  const headings = input.headings ?? [];
  const inNote = hasHeading(headings, TRANSLATION_HEADING);
  const legacy = input.hasLegacyTranslation === true;
  const thread = asText(input.frontmatter?.[THREAD_FIELD]);
  return {
    translated: inNote || legacy,
    summarized: hasHeading(headings, SUMMARY_HEADING),
    explained: hasHeading(headings, EXPLAIN_HEADING),
    qa: hasHeading(headings, QA_HEADING) || thread !== "",
    legacyTranslation: !inNote && legacy,
  };
}

// ── 行数据 ──────────────────────────────────────────────────────────────

/** 旧的独立译文笔记（0.2.0 之前的产物），列表里不当论文显示。 */
export function isTranslationNote(basename: string): boolean {
  return basename.endsWith(TRANSLATION_SUFFIX);
}

/** 某篇论文对应的旧译文笔记文件名（不含扩展名）。 */
export function legacyTranslationName(basename: string): string {
  return `${basename}${TRANSLATION_SUFFIX}`;
}

export function buildRow(input: PaperRowInput): PaperRow {
  const fm = input.frontmatter ?? {};
  const title = asText(fm.title) || input.basename;
  const shortTitle = normalizeShortTitle(fm[SHORT_TITLE_FIELD]);
  const authors = normalizeAuthors(fm.authors);
  const venue = asText(fm.venue);
  const pdf = asText(fm.pdf);
  return {
    path: input.path,
    basename: input.basename,
    title,
    shortTitle,
    displayTitle: shortTitle || title,
    authors,
    authorLabel: abbreviateAuthors(authors),
    year: asYear(fm.year),
    venue,
    added: asText(fm.added),
    pdfPath: pdf === "" ? null : pdf,
    group: asText(fm[GROUP_FIELD]),
    series: asText(fm[SERIES_FIELD]),
    badges: detectBadges(input),
    search: [shortTitle, title, ...authors, venue].join(" ").toLowerCase(),
  };
}

export function buildRows(inputs: PaperRowInput[]): PaperRow[] {
  return inputs.filter((i) => !isTranslationNote(i.basename)).map(buildRow);
}

// ── 搜索与筛选 ──────────────────────────────────────────────────────────

/** 空格分词，每个词都要命中（顺序无关）；空查询恒真。 */
export function matchesQuery(row: PaperRow, query: string): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter((t) => t !== "");
  if (terms.length === 0) return true;
  return terms.every((t) => row.search.includes(t));
}

export function filterRows(rows: PaperRow[], options: FilterOptions = {}): PaperRow[] {
  const query = options.query ?? "";
  const group = options.group ?? null;
  return rows.filter((row) => {
    if (group !== null && row.group !== group) return false;
    return matchesQuery(row, query);
  });
}

/** 分组栏上的计数：键 "" 是未分组。 */
export function countByGroup(rows: PaperRow[]): Record<string, number> {
  const counts: Record<string, number> = { "": 0 };
  for (const row of rows) counts[row.group] = (counts[row.group] ?? 0) + 1;
  return counts;
}

/**
 * 分组栏的显示顺序：设置里存的顺序在前（用户拖过、建过的），
 * 笔记里冒出来但设置里没有的分组按中文序补在后面；空名与重复都丢掉。
 */
export function mergeGroups(stored: string[], rows: PaperRow[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of stored) {
    const name = raw.trim();
    if (name !== "" && !seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  const discovered = [...new Set(rows.map((r) => r.group).filter((g) => g !== "" && !seen.has(g)))];
  discovered.sort((a, b) => a.localeCompare(b, "zh"));
  return out.concat(discovered);
}

// ── 排序 ────────────────────────────────────────────────────────────────

/** 空值（没填的 year / venue / added、未分组）永远排在最后，不跟着 asc/desc 翻面。 */
function isBlank(row: PaperRow, key: SortKey): boolean {
  switch (key) {
    case "year":
      return row.year === null;
    case "authors":
      return row.authors.length === 0;
    case "title":
      return row.displayTitle === "";
    default:
      return row[key] === "";
  }
}

function compareBy(a: PaperRow, b: PaperRow, key: SortKey): number {
  switch (key) {
    case "title":
      return a.displayTitle.localeCompare(b.displayTitle, "zh", { numeric: true });
    case "year":
      return (a.year ?? 0) - (b.year ?? 0);
    case "authors":
      return (a.authors[0] ?? "").localeCompare(b.authors[0] ?? "", "zh");
    case "added":
      return a.added.localeCompare(b.added);
    // venue / group 都是字符串列，按中文序（数字按数值）比
    default:
      return a[key].localeCompare(b[key], "zh", { numeric: true });
  }
}

/**
 * 稳定排序：主键相同按路径、再按标题，重排后行的先后不会随机跳。
 * 先比路径（0.21.0）：同一天导入的一批论文按文件名前缀（01、02…）排开，正好是阅读顺序。
 * 按名称排序时例外：简称相同先比正式题名，再比路径（0.20.0 定的）。
 */
export function sortRows(rows: PaperRow[], sort: SortState): PaperRow[] {
  const sign = sort.dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const blankA = isBlank(a, sort.key);
    const blankB = isBlank(b, sort.key);
    if (blankA !== blankB) return blankA ? 1 : -1;
    if (!blankA) {
      const primary = compareBy(a, b, sort.key);
      if (primary !== 0) return primary * sign;
    }
    const byPath = a.path.localeCompare(b.path, "zh", { numeric: true });
    const byTitle = a.title.localeCompare(b.title, "zh", { numeric: true });
    if (sort.key === "title") return byTitle !== 0 ? byTitle : byPath;
    return byPath !== 0 ? byPath : byTitle;
  });
}

/** 点列头：换一列就用该列的默认方向，点同一列则翻面。 */
export function nextSortState(current: SortState, key: SortKey): SortState {
  if (current.key !== key) return { key, dir: DESC_FIRST.has(key) ? "desc" : "asc" };
  return { key, dir: current.dir === "asc" ? "desc" : "asc" };
}

// ── 系列：分组内的第二层（0.21.0）────────────────────────────────────────

const CN_DIGITS: Record<string, number> = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

/**
 * 名字开头的中文序数（「一、」「十二 」「三．」）转成数字；没有返回 null。
 * 总览笔记的小节叫「一、早期样本」「二、基础工作」…，按码位比是 一 < 三 < 二，必须先按序数比。
 */
export function leadingCnNumber(name: string): number | null {
  const m = /^([零一二两三四五六七八九十]+)(?=[、．.：:\s]|$)/u.exec(name.trim());
  if (!m) return null;
  const s = m[1];
  if (s === "十") return 10;
  const i = s.indexOf("十");
  if (i < 0) {
    if (s.length !== 1) return null;
    return CN_DIGITS[s] ?? null;
  }
  const tens = i === 0 ? 1 : CN_DIGITS[s.slice(0, i)];
  const ones = i === s.length - 1 ? 0 : CN_DIGITS[s.slice(i + 1)];
  if (tens === undefined || ones === undefined) return null;
  return tens * 10 + ones;
}

/** 系列名的自然顺序：中文序数在前按序数比，其余按中文序（数字按数值）。 */
export function compareSeriesNames(a: string, b: string): number {
  const na = leadingCnNumber(a);
  const nb = leadingCnNumber(b);
  if (na !== null && nb !== null && na !== nb) return na - nb;
  if (na !== null && nb === null) return -1;
  if (na === null && nb !== null) return 1;
  return a.localeCompare(b, "zh", { numeric: true });
}

/**
 * 一个分组里系列的显示顺序：设置里存的顺序在前，笔记里冒出来的按 compareSeriesNames 补在后面。
 * 与 mergeGroups 同一套规则；空名与重复丢掉。
 */
export function mergeSeries(stored: string[], rowsInGroup: PaperRow[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of stored) {
    const name = raw.trim();
    if (name !== "" && !seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  const discovered = [...new Set(rowsInGroup.map((r) => r.series).filter((s) => s !== "" && !seen.has(s)))];
  discovered.sort(compareSeriesNames);
  return out.concat(discovered);
}

export interface RowSection {
  /** 系列名；空串 = 未分系列（永远最后一节） */
  name: string;
  rows: PaperRow[];
}

/**
 * 把一个分组里已排好序的行按系列分节。`order` 是 mergeSeries 的结果；
 * 没有系列的行归到末尾的空名节。所有行都没有系列时返回 null，视图照旧画平铺列表。
 * 节内顺序就是传入顺序（排序已经做过）；order 里没有行的系列不出节。
 */
export function sectionRows(rows: PaperRow[], order: string[]): RowSection[] | null {
  if (!rows.some((r) => r.series !== "")) return null;
  const byName = new Map<string, PaperRow[]>();
  for (const r of rows) {
    const list = byName.get(r.series);
    if (list) list.push(r);
    else byName.set(r.series, [r]);
  }
  const out: RowSection[] = [];
  for (const name of order) {
    const list = byName.get(name);
    if (list) {
      out.push({ name, rows: list });
      byName.delete(name);
    }
  }
  // order 里没有的（理论上 mergeSeries 已经补全；兜底）按自然顺序接上
  for (const name of [...byName.keys()].filter((n) => n !== "").sort(compareSeriesNames)) {
    out.push({ name, rows: byName.get(name)! });
  }
  const rest = byName.get("");
  if (rest) out.push({ name: "", rows: rest });
  return out;
}

// ── 底部任务栏 ──────────────────────────────────────────────────────────

/** 任务耗时：一分钟以内只写秒，超过写「N 分 SS 秒」。 */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  if (total < 60) return `${total} 秒`;
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min} 分 ${String(sec).padStart(2, "0")} 秒`;
}
