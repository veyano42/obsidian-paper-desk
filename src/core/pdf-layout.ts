/* PDF 版面分析的纯函数：行合并、分栏、段落切分、连字符还原、bbox 聚类、图注识别。
   本文件零 Obsidian、零 pdf.js 依赖，只吃普通对象，可用 node 直接测。
   坐标一律是 PDF 用户空间：原点在页面左下，y 向上增大。 */

// ── 基本几何 ──────────────────────────────────────────────────────────

/** PDF 用户空间的矩形，x0 < x1、y0 < y1 */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 一个字形串（pdf.js getTextContent 的一项，已换算成 PDF 坐标） */
export interface TextPiece {
  str: string;
  /** 基线左端 x */
  x: number;
  /** 基线 y */
  y: number;
  /** 排版宽度 */
  width: number;
  /** 字号（取变换矩阵的纵向缩放） */
  fontSize: number;
  fontName: string;
}

/** 合并同一基线后的一行 */
export interface TextLine {
  text: string;
  x0: number;
  x1: number;
  /** 基线 y */
  y: number;
  fontSize: number;
  /** 分栏序号：0 左栏 / 单栏，1 右栏 */
  column: number;
}

export function makeBox(x0: number, y0: number, x1: number, y1: number): Box {
  return { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) };
}

export function boxWidth(b: Box): number {
  return b.x1 - b.x0;
}

export function boxHeight(b: Box): number {
  return b.y1 - b.y0;
}

export function boxArea(b: Box): number {
  return Math.max(0, boxWidth(b)) * Math.max(0, boxHeight(b));
}

export function unionBox(a: Box, b: Box): Box {
  return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
}

export function expandBox(b: Box, dx: number, dy: number): Box {
  return { x0: b.x0 - dx, y0: b.y0 - dy, x1: b.x1 + dx, y1: b.y1 + dy };
}

export function clampBox(b: Box, page: Box): Box {
  return {
    x0: Math.max(b.x0, page.x0),
    y0: Math.max(b.y0, page.y0),
    x1: Math.min(b.x1, page.x1),
    y1: Math.min(b.y1, page.y1),
  };
}

export function boxesIntersect(a: Box, b: Box): boolean {
  return a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
}

/** 交集面积 / 较小者面积。用于判断两个候选区域是否其实是同一块。 */
export function overlapRatio(a: Box, b: Box): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (w <= 0 || h <= 0) return 0;
  const small = Math.min(boxArea(a), boxArea(b));
  return small <= 0 ? 0 : (w * h) / small;
}

/** inner 有多大比例落在 outer 里（0–1）。用来判断一行字是不是「在区域内」。 */
export function containedRatio(inner: Box, outer: Box): number {
  const w = Math.min(inner.x1, outer.x1) - Math.max(inner.x0, outer.x0);
  const h = Math.min(inner.y1, outer.y1) - Math.max(inner.y0, outer.y0);
  if (w <= 0 || h <= 0) return 0;
  const a = boxArea(inner);
  return a <= 0 ? 0 : (w * h) / a;
}

/** inner 的高度有多大比例落在 [y0, y1] 里（0–1）。横竖两个方向要分开判时用。 */
export function yContainedRatio(inner: Box, y0: number, y1: number): number {
  const h = Math.min(inner.y1, y1) - Math.max(inner.y0, y0);
  const own = boxHeight(inner);
  if (h <= 0) return 0;
  return own <= 0 ? 1 : Math.min(1, h / own);
}

/** 横向重叠长度 / 较小者宽度 */
export function xOverlapRatio(a: Box, b: Box): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  if (w <= 0) return 0;
  const small = Math.min(boxWidth(a), boxWidth(b));
  return small <= 0 ? 0 : w / small;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * 带权中位数。求「正文字号」必须按**字符数**加权而不是按行数：
 * 满是图的一页上，坐标轴刻度、图例、单元格能占掉几十行，裸中位数会算出 5.3pt
 * 这种根本不是正文的字号（实测 样例 A 第 10 页），据此判「这行是不是正文」全盘皆错。
 */
export function weightedMedian(values: number[], weights: number[]): number {
  const pairs = values
    .map((v, i) => ({ v, w: weights[i] ?? 0 }))
    .filter((p) => p.w > 0 && Number.isFinite(p.v))
    .sort((a, b) => a.v - b.v);
  const total = pairs.reduce((s, p) => s + p.w, 0);
  if (total <= 0) return median(values);
  let acc = 0;
  for (const p of pairs) {
    acc += p.w;
    if (acc >= total / 2) return p.v;
  }
  return pairs[pairs.length - 1].v;
}

// ── 行合并 ────────────────────────────────────────────────────────────

export interface Gutter {
  x0: number;
  x1: number;
}

/**
 * 双栏页的栏间空白带。
 *
 * 两栏期刊（Elsevier、ICML 之类）左右栏的基线常常严格对齐，`mergeItemsToLines`
 * 只按 y 分组就会把左右栏的文字并成一行（样例 B 12 页里有 10 页如此，
 * 于是 "5. Conclusion Declaration of competing interest" 这种句子会出现在正文里）。
 * 所以要先找出栏间那条竖直空白带，合并时按它切开。
 *
 * 判据保守：只在页宽中间 20% 里找；带内字形覆盖必须低于全页峰值的 5%；
 * 带宽至少 8pt；两侧各自至少占 25% 的字形。达不到就返回 null，按单栏处理。
 */
export function detectGutter(pieces: TextPiece[], pageWidth: number): Gutter | null {
  if (pieces.length < 40 || pageWidth <= 0) return null;
  const step = 2;
  const bins = Math.ceil(pageWidth / step);
  const cover = new Array<number>(bins).fill(0);
  for (const p of pieces) {
    const a = Math.max(0, Math.floor(p.x / step));
    const b = Math.min(bins - 1, Math.floor((p.x + Math.max(p.width, 1)) / step));
    for (let i = a; i <= b; i++) cover[i]++;
  }
  const peak = Math.max(...cover);
  if (peak === 0) return null;
  const quiet = Math.max(1, Math.floor(peak * 0.05));

  const lo = Math.max(0, Math.floor((pageWidth * 0.4) / step));
  const hi = Math.min(bins - 1, Math.ceil((pageWidth * 0.6) / step));
  let best: { start: number; run: number } | null = null;
  let start = -1;
  for (let i = lo; i <= hi + 1; i++) {
    const isQuiet = i <= hi && cover[i] <= quiet;
    if (isQuiet) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      const run = i - start;
      if (!best || run > best.run) best = { start, run };
      start = -1;
    }
  }
  if (!best || best.run * step < 8) return null;

  const x0 = best.start * step;
  const x1 = (best.start + best.run) * step;
  const left = pieces.filter((p) => p.x + p.width <= x0 + 1).length;
  const right = pieces.filter((p) => p.x >= x1 - 1).length;
  if (left < pieces.length * 0.25 || right < pieces.length * 0.25) return null;
  return { x0, x1 };
}

/**
 * 把同一基线上的字形串并成行。tolerance 为空时按字号自适应。
 * 传了 `gutter` 就在栏间空白带处把跨栏的行拆开（双栏期刊必需）。
 */
export function mergeItemsToLines(pieces: TextPiece[], tolerance?: number, gutter?: Gutter | null): TextLine[] {
  const kept = pieces.filter((p) => p.str !== "" && Number.isFinite(p.x) && Number.isFinite(p.y));
  if (kept.length === 0) return [];
  const baseTol = tolerance ?? Math.max(1.2, median(kept.map((p) => p.fontSize)) * 0.35);

  // 先按 y 从上到下（y 大在前），同 y 按 x 从左到右
  const sorted = [...kept].sort((a, b) => (Math.abs(a.y - b.y) > baseTol ? b.y - a.y : a.x - b.x));

  const groups: TextPiece[][] = [];
  for (const p of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last[0].y - p.y) <= baseTol) last.push(p);
    else groups.push([p]);
  }

  // 同一基线上跨栏的两段文字要拆成两行；真正通栏的行（有字形横跨空白带）不拆
  const split: TextPiece[][] = [];
  for (const g of groups) {
    if (!gutter || g.some((p) => p.x < gutter.x0 && p.x + p.width > gutter.x1)) {
      split.push(g);
      continue;
    }
    const left = g.filter((p) => p.x + p.width / 2 <= gutter.x0);
    const right = g.filter((p) => p.x + p.width / 2 > gutter.x0);
    if (left.length > 0 && right.length > 0) {
      split.push(left, right);
    } else {
      split.push(g);
    }
  }

  const lines: TextLine[] = [];
  for (const g of split) {
    const ps = [...g].sort((a, b) => a.x - b.x);
    const fontSize = median(ps.map((p) => p.fontSize)) || ps[0].fontSize;
    let text = "";
    let cursor = ps[0].x;
    for (const p of ps) {
      const gap = p.x - cursor;
      if (text !== "" && gap > fontSize * 0.2 && !text.endsWith(" ") && !p.str.startsWith(" ")) text += " ";
      text += p.str;
      cursor = p.x + p.width;
    }
    text = text.replace(/\s+/g, " ").trim();
    if (text === "") continue;
    lines.push({
      text,
      x0: ps[0].x,
      x1: Math.max(...ps.map((p) => p.x + p.width)),
      y: median(ps.map((p) => p.y)),
      fontSize,
      column: 0,
    });
  }
  return lines;
}

// ── 分栏 ──────────────────────────────────────────────────────────────

/** 判断是否双栏；是则返回分栏中线 x，否则返回 null。 */
export function detectColumnSplit(lines: TextLine[], pageWidth: number): number | null {
  const body = lines.filter((l) => boxWidth({ x0: l.x0, y0: 0, x1: l.x1, y1: 0 }) > pageWidth * 0.05);
  if (body.length < 12) return null;
  const mid = pageWidth / 2;
  const band = pageWidth * 0.03;
  let crossing = 0;
  let left = 0;
  let right = 0;
  for (const l of body) {
    if (l.x0 < mid - band && l.x1 > mid + band) crossing++;
    else if (l.x1 <= mid + band) left++;
    else right++;
  }
  const total = body.length;
  if (crossing / total > 0.2) return null;
  if (left / total < 0.2 || right / total < 0.2) return null;
  return mid;
}

/** 给每行标上栏号并按「先左栏后右栏、栏内自上而下」排序。 */
export function orderLines(lines: TextLine[], pageWidth: number): TextLine[] {
  const split = detectColumnSplit(lines, pageWidth);
  if (split === null) {
    return [...lines].map((l) => ({ ...l, column: 0 })).sort((a, b) => b.y - a.y || a.x0 - b.x0);
  }
  const band = pageWidth * 0.03;
  const tagged = lines.map((l) => {
    // 跨栏的行（标题、通栏图注）归到左栏，保持它在阅读流里的位置
    const spans = l.x0 < split - band && l.x1 > split + band;
    const column = spans ? 0 : (l.x0 + l.x1) / 2 > split ? 1 : 0;
    return { ...l, column };
  });
  return tagged.sort((a, b) => a.column - b.column || b.y - a.y || a.x0 - b.x0);
}

// ── 段落与连字符 ──────────────────────────────────────────────────────

/** 全文（或本页）里出现过的、不带连字符的整词，小写。见 `buildWordSet`。 */
export type HyphenVocabulary = ReadonlySet<string>;

const WORD_RE = /[A-Za-zÀ-ɏ]+/g;

/**
 * 收集一批文本里出现过的「不带连字符的整词」（小写），供 `joinHyphenated` 判断
 * 行末的连字符是排版断词还是词本身自带的。
 *
 * 注意分词按非字母切开，`real-world` 贡献的是 `real` 与 `world` 两个词，
 * 不会贡献 `realworld`——这正是判据成立的前提。
 */
export function buildWordSet(texts: Iterable<string>): Set<string> {
  const set = new Set<string>();
  for (const text of texts) {
    const found = text.match(WORD_RE);
    if (!found) continue;
    for (const w of found) if (w.length > 1) set.add(w.toLowerCase());
  }
  return set;
}

/**
 * 行末连字符断词还原：`inter-\nnational` → `international`。
 *
 * 传了 `vocabulary` 就走保守策略：只有「去掉连字符拼接出来的词」在全文别处以无连字符
 * 形式出现过才合并，否则认为这个连字符是词本身自带的（`real-` + `world` → `real-world`），
 * 原样保留。不传则一律合并（旧行为，纯函数单测与不掌握全文的调用方用）。
 *
 * 返回 null 表示两行之间不是连字符断词，调用方该用空格拼。
 */
export function joinHyphenated(prev: string, next: string, vocabulary?: HyphenVocabulary): string | null {
  const tail = /([A-Za-zÀ-ɏ]+)-$/.exec(prev);
  if (!tail) return null;
  const head = /^([a-zÀ-ɏ][A-Za-zÀ-ɏ]*)/.exec(next);
  if (!head) return null;
  if (!vocabulary) return prev.slice(0, -1) + next;
  const joined = (tail[1] + head[1]).toLowerCase();
  if (vocabulary.has(joined)) return prev.slice(0, -1) + next;
  // 本来就带连字符的复合词恰好断在行末：连字符保留，两行直接接上
  return prev + next;
}

/** 两行之间是否该断段：竖直间距明显大于常规行距，或上一行明显短于栏宽。 */
export function isParagraphBreak(prev: TextLine, next: TextLine, leading: number, columnWidth: number): boolean {
  if (prev.column !== next.column) return true;
  const gap = prev.y - next.y;
  if (gap > leading * 1.55) return true;
  if (Math.abs(prev.fontSize - next.fontSize) > 0.8) return true;
  // 上一行没排满且下一行左边界缩进 → 新段
  const short = prev.x1 - prev.x0 < columnWidth * 0.72;
  const indented = next.x0 - prev.x0 > next.fontSize * 0.8;
  return short && indented;
}

/** 把排好序的行拼成段落文本数组。`vocabulary` 见 `joinHyphenated`。 */
export function linesToParagraphs(lines: TextLine[], vocabulary?: HyphenVocabulary): string[] {
  if (lines.length === 0) return [];
  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].column !== lines[i - 1].column) continue;
    const g = lines[i - 1].y - lines[i].y;
    if (g > 0 && g < 60) gaps.push(g);
  }
  const leading = median(gaps) || median(lines.map((l) => l.fontSize)) * 1.2 || 12;
  const columnWidth = median(lines.map((l) => l.x1 - l.x0)) * 1.35 || 1;

  const paragraphs: string[] = [];
  let current = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (current === "") {
      current = line.text;
    } else {
      const joined = joinHyphenated(current, line.text, vocabulary);
      current = joined !== null ? joined : current + " " + line.text;
    }
    const next = lines[i + 1];
    if (!next || isParagraphBreak(line, next, leading, columnWidth)) {
      paragraphs.push(current.trim());
      current = "";
    }
  }
  if (current.trim() !== "") paragraphs.push(current.trim());
  return paragraphs.filter((p) => p !== "");
}

// ── bbox 聚类 ─────────────────────────────────────────────────────────

/** 把互相靠近（外扩 gap 后相交）的矩形并成若干簇。返回每簇的外接框与成员数。 */
export function clusterBoxes(boxes: Box[], gap: number): { box: Box; count: number }[] {
  const parent = boxes.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const union = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  const grown = boxes.map((b) => expandBox(b, gap, gap));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxesIntersect(grown[i], grown[j])) union(i, j);
    }
  }
  const acc = new Map<number, { box: Box; count: number }>();
  for (let i = 0; i < boxes.length; i++) {
    const r = find(i);
    const cur = acc.get(r);
    if (cur) acc.set(r, { box: unionBox(cur.box, boxes[i]), count: cur.count + 1 });
    else acc.set(r, { box: { ...boxes[i] }, count: 1 });
  }
  return [...acc.values()];
}

/**
 * 页眉页脚带：页边 6% 以内的极扁矩形。
 * 注意**不能**顺手把「近满宽的细线」也当分隔线滤掉——单栏排版里表格的
 * 顶线/底线本来就接近版心宽度，滤掉之后表格只剩中间的 \cmidrule，
 * 截图就会从表格中间切起（实测 样例 B 第 10 页 Table 4）。
 */
export function isPageFurniture(b: Box, _pageWidth: number, pageHeight: number): boolean {
  const h = boxHeight(b);
  const nearTop = b.y0 > pageHeight * 0.94;
  const nearBottom = b.y1 < pageHeight * 0.06;
  if ((nearTop || nearBottom) && h < pageHeight * 0.03) return true;
  return false;
}

/** 极扁的横线（booktabs 的表格线、坐标轴等） */
export function isHorizontalRule(b: Box): boolean {
  return boxHeight(b) <= 2.5 && boxWidth(b) >= 12;
}

/**
 * 同一条表格线常被拆成每列一小段（booktabs 的 \cmidrule，实测一行 12 段）。
 * 先按 y 归拢、再把首尾相接的段并成整条线，否则跨列的 x 重叠判断永远不成立。
 */
export function mergeCollinearRules(rules: Box[], yTolerance = 1.5, xGap = 12): Box[] {
  const sorted = [...rules].sort((a, b) => b.y1 - a.y1 || a.x0 - b.x0);
  const rows: Box[][] = [];
  for (const r of sorted) {
    const row = rows[rows.length - 1];
    if (row && Math.abs((row[0].y0 + row[0].y1) / 2 - (r.y0 + r.y1) / 2) <= yTolerance) row.push(r);
    else rows.push([r]);
  }
  const out: Box[] = [];
  for (const row of rows) {
    const segments = [...row].sort((a, b) => a.x0 - b.x0);
    let current = segments[0];
    for (let i = 1; i < segments.length; i++) {
      if (segments[i].x0 - current.x1 <= xGap) current = unionBox(current, segments[i]);
      else {
        out.push(current);
        current = segments[i];
      }
    }
    out.push(current);
  }
  return out;
}

// ── 图注 ──────────────────────────────────────────────────────────────

export type FigureKind = "figure" | "table";

export interface CaptionLabel {
  kind: FigureKind;
  /** 图注里的编号，原样保留（可能是 1、2a、I） */
  label: string;
}

const CAPTION_RE = /^\s*(figure|fig\.?|table|tab\.?|附表|附图|图|表)\s*([0-9]+[a-z]?|[ivxlc]+)\b/i;

/** 识别「Figure 3: …」「Table 1.」「图 2」这样的图注行首。 */
export function parseCaptionLabel(text: string): CaptionLabel | null {
  const m = CAPTION_RE.exec(text);
  if (!m) return null;
  // A reference in prose ("Table 10 shows …") and a table row named "Figure 8"
  // are not captions. Punctuation alone is insufficient: Springer uses no colon.
  const tail = text.slice(m[0].length).replace(/^[\s:.,)–—-]+/, "");
  if (/^(?:shows?|compares?|reports?|presents?|lists?|summari[sz]es?|illustrates?|indicates?|exhibits?|gives?|provides?|demonstrates?|contains?|describes?|reveals?|suggests?|confirms?|extends?|expands?|displays?|depicts?|outlines?|also|above|below|we|and\b|is\b|are\b|was\b|were\b|can)\b/i.test(tail)) return null;
  if (/^(?:[+−–-]?\d[\d.]*\s+){2}/.test(tail) || (tail === "" && /[.,)]\s*$/.test(text))) return null;
  const head = m[1].toLowerCase();
  const kind: FigureKind = head.startsWith("tab") || head === "表" || head === "附表" ? "table" : "figure";
  return { kind, label: m[2] };
}

/** 一行文字的外接框（基线上下按字号估）。 */
export function textLineBox(l: TextLine): Box {
  return makeBox(l.x0, l.y - l.fontSize * 0.25, l.x1, l.y + l.fontSize * 0.85);
}

/**
 * 给一个候选区域找图注：图注一般紧贴区域下方（图）或上方（表），
 * 横向要与区域重叠。返回命中的行索引与解析结果。
 */
export function findCaptionFor(
  box: Box,
  lines: TextLine[],
  maxDistance = 72
): { line: TextLine; index: number; kind: FigureKind; label: string } | null {
  let best: { line: TextLine; index: number; kind: FigureKind; label: string; score: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const parsed = parseCaptionLabel(l.text);
    if (!parsed) continue;
    const lineBox = makeBox(l.x0, l.y, l.x1, l.y + l.fontSize);
    if (xOverlapRatio(box, lineBox) < 0.25) continue;
    const below = box.y0 - (l.y + l.fontSize);
    const above = l.y - box.y1;
    let distance: number;
    if (below >= -2 && below <= maxDistance) distance = Math.max(0, below);
    else if (above >= -2 && above <= maxDistance) distance = Math.max(0, above);
    else continue;
    // 图注通常在图下、表注在表上；方向对上的加分（距离减半）
    const directional = parsed.kind === "table" ? above >= -2 : below >= -2;
    const score = directional ? distance / 2 : distance;
    if (!best || score < best.score) best = { line: l, index: i, kind: parsed.kind, label: parsed.label, score };
  }
  if (!best) return null;
  return { line: best.line, index: best.index, kind: best.kind, label: best.label };
}

/** 把重叠度高的候选区域合并，避免同一张图被切成两块。 */
export function mergeOverlapping<T extends { box: Box }>(items: T[], threshold = 0.3): T[] {
  const out: T[] = [];
  for (const it of items) {
    const hit = out.find((o) => overlapRatio(o.box, it.box) > threshold);
    if (hit) hit.box = unionBox(hit.box, it.box);
    else out.push({ ...it });
  }
  return out;
}

/**
 * 横线成组：x 重叠 ≥ 0.55 且竖直间距 ≤ maxGap 的线归为同一张表。
 * `captionBoxes` 里的行（Table N / Figure N）是硬分界：一页上下两张表之间隔着
 * 「Table 5」标题时不能合成一张，否则截图会从上一张表的中间切起。
 */
export function groupTableRules(rules: Box[], captionBoxes: Box[] = [], maxGap = 280): Box[] {
  const sorted = [...rules].sort((a, b) => b.y1 - a.y1);
  const used = new Array<boolean>(sorted.length).fill(false);
  const out: Box[] = [];
  // 2pt 容差：`textLineBox` 给图注留了 0.25 字号的降部，而 booktabs 的 \toprule 正好
  // 压在图注基线下方 1pt 处。不留容差的话「Table 1」自己的图注会被当成它那张表的
  // 硬分界，顶线被切出去，截图从表头**下面**开始（实测 样例 A 第 6 页）。
  const captionBetween = (top: number, bottom: number, box: Box): boolean =>
    captionBoxes.some((c) => c.y0 < top - 2 && c.y1 > bottom + 2 && xOverlapRatio(c, box) > 0.15);

  for (let i = 0; i < sorted.length; i++) {
    if (used[i]) continue;
    let box = sorted[i];
    let count = 1;
    used[i] = true;
    for (let j = i + 1; j < sorted.length; j++) {
      if (used[j]) continue;
      if (xOverlapRatio(box, sorted[j]) < 0.55) continue;
      // A plot below a table has shorter axes/grid rules. They must never
      // extend the table down through the plot just because their x ranges overlap.
      const ratio = Math.min(boxWidth(box), boxWidth(sorted[j])) / Math.max(boxWidth(box), boxWidth(sorted[j]));
      if (ratio < 0.8 || Math.abs(box.x0 - sorted[j].x0) > 8) continue;
      if (box.y0 - sorted[j].y1 > maxGap) continue;
      if (captionBetween(box.y0, sorted[j].y1, box)) break;
      box = unionBox(box, sorted[j]);
      used[j] = true;
      count++;
    }
    if (count >= 2) out.push(box);
  }
  return out;
}

// ── 图注锚定的图表区域（0.2.0）─────────────────────────────

/**
 * 一段图注（首行 + 续行）在页面上的位置。
 *
 * 续行判据里最要紧的一条是「上一行以句号收尾就结束」：Table N 的图注在表格**上方**，
 * 紧跟着就是表头行（`Dataset #Channel Sampling Rate …`），字号、缩进、行距全都和图注续行
 * 一模一样。没有这条判据，表头会被当成图注续行吸进图注框里，接着「从图注向下扫描」
 * 就从表头**下面**开始，截出来的表格正好缺一行表头——用户样本里 Table 1/2/3/4 全中招。
 */
export interface CaptionSpan {
  /** 图注首行行号 */
  index: number;
  /** 图注末行行号（含） */
  endIndex: number;
  kind: FigureKind;
  /** 图注里的编号，原样保留 */
  label: string;
  /** 整段图注的外接框 */
  box: Box;
}

/** 找出页面上所有图注（含续行），按行号升序，互不重叠。 */
export function findCaptionSpans(lines: TextLine[], maxLines = 12, rules: Box[] = []): CaptionSpan[] {
  const out: CaptionSpan[] = [];
  let i = 0;
  while (i < lines.length) {
    const parsed = parseCaptionLabel(lines[i].text);
    if (!parsed) {
      i++;
      continue;
    }
    const first = lines[i];
    let box = textLineBox(first);
    let end = i;
    for (let j = i + 1; j < lines.length && j - i < maxLines; j++) {
      if (/[.。！？!?]\s*$/.test(lines[j - 1].text)) break;
      const l = lines[j];
      // A table's top rule separates its caption from headers/cells even when
      // the caption has no final period and uses exactly the same font size.
      if (rules.some((r) => r.y1 < lines[j - 1].y && r.y0 > l.y &&
        xOverlapRatio(r, textLineBox(first)) > 0.3)) break;
      if (l.column !== first.column) break;
      if (parseCaptionLabel(l.text) !== null) break;
      if (Math.abs(l.fontSize - first.fontSize) > 0.6) break;
      if (lines[j - 1].y - l.y <= 0 || lines[j - 1].y - l.y > first.fontSize * 1.8) break;
      if (xOverlapRatio(textLineBox(first), textLineBox(l)) < 0.3) break;
      box = unionBox(box, textLineBox(l));
      end = j;
    }
    out.push({ index: i, endIndex: end, kind: parsed.kind, label: parsed.label, box });
    i = end + 1;
  }
  return out;
}

/** 版心（栏）宽估计：行宽中位数以上那一半的中位数，比裸中位数更接近排满的正文行。 */
export function estimateColumnWidth(lines: TextLine[]): number {
  const widths = lines.map((l) => l.x1 - l.x0).filter((w) => w > 0);
  if (widths.length === 0) return 0;
  const m = median(widths);
  const upper = widths.filter((w) => w >= m);
  return median(upper) || m;
}

export interface BodyTextOptions {
  /** 页面正文字号中位数 */
  bodyFontSize: number;
  /** 版心宽 */
  columnWidth: number;
  /**
   * 图形聚类框：落在里面的宽行是表格行 / 图内文字，不是正文。
   *
   * 这里要传**没有吸收过文字**的原始聚类框（位图簇、矢量簇、表格上下线围出的框）。
   * 传吸收过文字的框会反噬：那种框常常已经把图下面的一整段正文卷了进来，
   * 于是这段正文被判成「图内文字」，扫描不再停在它这里，一路截到页脚
   * （实测 样例 A 第 8 页 Table 4 与第 10 页 Figure 8 都栽在这上面）。
   */
  clusters: Box[];
}

/**
 * 这一行是不是「正文」——图注锚定扫描的终点判据。
 *
 * 光看宽度和字号不够：booktabs 表格的数据行排满整个版心、字号与正文相同，
 * 会让「从表注向下扫描」在表头处就停住。所以再加一条否决：落在已有图形聚类框
 * （表格上下线围出的框、矢量图簇、位图簇）里的行不算正文。
 */
export function isBodyTextLine(line: TextLine, box: Box, opts: BodyTextOptions): boolean {
  if (parseCaptionLabel(line.text) !== null) return false;
  if (boxWidth(box) < opts.columnWidth * 0.55) return false;
  // 字号只设**下限**，不设上限：章节标题、论文题名都得算「正文」（图不许越过它们），
  // 而图内文字一律比正文小。ICLR 的小型大写章节标题实测 8pt / 正文 10pt，所以留到 0.75。
  if (line.fontSize < opts.bodyFontSize * 0.75) return false;
  return !opts.clusters.some((c) => containedRatio(box, expandBox(c, 3, 3)) > 0.6);
}

/**
 * 逐行标出「这是正文」，并把段末短行、绕图排版的窄行一并算进去。
 *
 * `isBodyTextLine` 靠行宽认正文，于是段落最后那半行（"scenarios."）和文字绕着插图排
 * 时被挤窄的那几行都认不出来，图区就会一路吃到它们头上（实测 样例 A 第 9 页 Figure 6
 * 顶上多出一行 "scenarios."、第 1 页 Figure 1 左边缘带出半列正文）。
 * 这里补一条延续判据：紧跟在正文行后面、同栏、行距正常、左边界对齐的行也是正文，
 * 并沿着阅读顺序传递下去。`lines` 必须是 `orderLines` 排好的阅读序。
 */
export function markBodyTextLines(lines: TextLine[], opts: BodyTextOptions): boolean[] {
  const boxes = lines.map(textLineBox);
  const flags = lines.map((l, i) => isBodyTextLine(l, boxes[i], opts));
  for (let i = 1; i < lines.length; i++) {
    if (flags[i]) continue;
    const prev = lines[i - 1];
    const l = lines[i];
    if (!flags[i - 1] || prev.column !== l.column) continue;
    if (parseCaptionLabel(l.text) !== null) continue;
    if (l.fontSize < opts.bodyFontSize * 0.75) continue;
    const gap = prev.y - l.y;
    if (gap <= 0 || gap > l.fontSize * 2.2) continue;
    if (Math.abs(l.x0 - prev.x0) > l.fontSize * 2) continue;
    if (opts.clusters.some((c) => containedRatio(boxes[i], expandBox(c, 3, 3)) > 0.6)) continue;
    flags[i] = true;
  }
  return flags;
}

export interface CaptionAnchorOptions extends BodyTextOptions {
  pageWidth: number;
  pageHeight: number;
  /** 原始图元（位图 / 矢量路径 / 表格线）的外接框，已剔除页眉页脚 */
  graphics: Box[];
  /** 栏间空白带；单栏传 null。给了就不让横向搜索带越过它。 */
  gutter?: Gutter | null;
  /** 区域四周留白，默认 6pt */
  margin?: number;
  /** Table rules also prevent caption continuations swallowing table headers. */
  rules?: Box[];
  rasters?: Box[];
}

export interface AnchoredRegion {
  caption: CaptionSpan;
  /** 最终裁剪框（不含图注行） */
  box: Box;
  /** 图注与最近一行正文之间的空隙带；上层拿聚类结果校正时不许超出它 */
  band: Box;
  /** 参与并集的元素个数 */
  elements: number;
}

/**
 * 「图注锚定 + 文本流空隙」定位图表区域。
 *
 * 1. 图注行确定图表在页面里的位置：图注在图下（向上扫）、表注在表上（向下扫）；
 * 2. 从图注往那个方向扫到**最近一行正文**（或页眉页脚、别的图注）为止，
 *    中间这段连续空白就是图表的纵向范围；
 * 3. 横向取整栏，把带内所有图元与文字求并集（多子图 (a)(b)(c) 横排因此天然并成一张），
 *    再按纵向连通性剔掉空隙带另一头浮着的别的块；
 * 4. 并集外扩 margin，最后夹回空隙带内、并避开相邻文字——不会吃到正文或图注本身。
 *
 * 纯几何，不认识 pdf.js。
 */
export function anchorFiguresByCaption(lines: TextLine[], opts: CaptionAnchorOptions): AnchoredRegion[] {
  const captions = findCaptionSpans(lines, 12, opts.rules);
  if (captions.length === 0) return [];

  const margin = opts.margin ?? 6;
  const page = makeBox(0, 0, opts.pageWidth, opts.pageHeight);
  const boxes = lines.map(textLineBox);
  const inCaption = new Array<number>(lines.length).fill(-1);
  captions.forEach((c, ci) => {
    for (let i = c.index; i <= c.endIndex; i++) inCaption[i] = ci;
  });
  const body = markBodyTextLines(lines, opts);
  const stops = lines.map(
    (_l, i) => inCaption[i] >= 0 || isPageFurniture(boxes[i], opts.pageWidth, opts.pageHeight) || body[i]
  );

  const out: AnchoredRegion[] = [];
  for (let ci = 0; ci < captions.length; ci++) {
    const cap = captions[ci];
    // Tables may have captions above OR below. The ruled rectangle is stronger
    // evidence than body-font heuristics (table cells often use the body font).
    if (cap.kind === "table") {
      const tables = groupTableRules(opts.rules ?? [], captions.map((c) => c.box));
      const adjacent = tables.filter((b) => {
        const distance = Math.min(Math.abs(b.y0 - cap.box.y1), Math.abs(cap.box.y0 - b.y1));
        return xOverlapRatio(b, cap.box) >= 0.65 && distance <= 36 &&
          boxHeight(b) >= 12 && boxWidth(b) >= 40 &&
          (b.y0 >= cap.box.y1 - 2 || b.y1 <= cap.box.y0 + 3);
      }).sort((a, b) => Math.min(Math.abs(a.y0-cap.box.y1), Math.abs(a.y1-cap.box.y0)) -
        Math.min(Math.abs(b.y0-cap.box.y1), Math.abs(b.y1-cap.box.y0)));
      if (adjacent.length) {
        let b = adjacent[0];
        // Small, contiguous notes below a table belong to the table. Stop at
        // normal body text or another caption; do not leave half a note cut off.
        for (const l of [...lines].sort((a,b) => b.y-a.y)) {
          if (l.y >= b.y0 || b.y0-l.y > 14 || l.fontSize >= opts.bodyFontSize * 0.95 ||
            parseCaptionLabel(l.text) || l.x0 < b.x0-3 || l.x1 > b.x1+3) continue;
          b = unionBox(b, textLineBox(l));
        }
        const box = clampBox(expandBox(b, 3, 3), page);
        if (b.y1 <= cap.box.y0 + 3) box.y1 = Math.min(box.y1, cap.box.y0 - 1);
        else box.y0 = Math.max(box.y0, cap.box.y1 + 1);
        out.push({caption: cap, box, band: box, elements: 1});
        continue;
      }
    }
    // Narrow side captions are common in journals. Do not scan above them and
    // accidentally crop the equation preceding a diagram at the page bottom.
    if (cap.kind === "figure" && boxWidth(cap.box) < opts.pageWidth * 0.28) {
      const sidePrimitives = opts.graphics.filter((b) => b.x0 >= cap.box.x1 + 2 &&
        b.y0 >= cap.box.y0 - 18 && b.y1 <= cap.box.y1 + 18);
      const sides = [...opts.clusters, ...clusterBoxes(sidePrimitives, 8).map((c) => c.box)].filter((b) =>
        b.x0 >= cap.box.x1 - 2 && b.x0 - cap.box.x1 < 100 &&
        boxWidth(b) > boxWidth(cap.box) && boxHeight(b) > 25 &&
        yContainedRatio(cap.box, b.y0 - 12, b.y1 + 12) > 0.3
      ).sort((a,b) => boxArea(b)-boxArea(a));
      if (sides.length) {
        const box = clampBox(expandBox(sides[0], margin, margin), page);
        box.x0 = Math.max(box.x0, cap.box.x1 + 2);
        out.push({caption: cap, box, band: box, elements: 1});
        continue;
      }
    }
    const capWidth = boxWidth(cap.box);
    const slack = Math.max(24, capWidth * 0.12);
    const g = opts.gutter;
    const crossesRaster = (opts.rasters ?? []).some((b) => g && b.x0 < g.x0 && b.x1 > g.x1 &&
      b.y0 >= cap.box.y1 - 2 && b.y0 - cap.box.y1 < 30 && xOverlapRatio(b, cap.box) > 0.8);
    const spansGutter = crossesRaster || (g ? cap.box.x0 < g.x0 && cap.box.x1 > g.x1 : true);
    const clampX = (x0: number, x1: number): [number, number] => {
      let a = Math.max(0, x0);
      let b = Math.min(opts.pageWidth, x1);
      if (g && !spansGutter) {
        if (cap.box.x1 <= g.x1) b = Math.min(b, g.x1);
        else a = Math.max(a, g.x0);
      }
      return [a, b];
    };

    // 图注在下（figure）→ 向上找图；表注在上（table）→ 向下找表
    const up = cap.kind !== "table";
    const from = up ? cap.box.y1 : cap.box.y0;

    /* 横向搜索带从图注自身的跨度起步，收到元素后按并集往外长（最多三轮）。
       起步必须窄：文字绕着插图排时，图旁边同一高度上就有正文行，带子一宽扫描立刻
       被卡死、空隙带高度归零（样例 A 第 1 页 Figure 1）。
       长出去也必须能长：图注比图窄是常态，样例 B 第 3 页那张表的表注只有
       "Table 1 / Parameters." 两个词，宽度不到表格的六分之一。 */
    let [searchX0, searchX1] = clampX(cap.box.x0 - slack, cap.box.x1 + slack);

    let region: { box: Box; band: Box; elements: number } | null = null;
    for (let round = 0; round < 3; round++) {
      const searchX = makeBox(searchX0, 0, searchX1, opts.pageHeight);
      let limit = up ? opts.pageHeight : 0;
      for (const previous of out) {
        if (xOverlapRatio(previous.box, searchX) < 0.25) continue;
        if (up && previous.box.y0 >= from) limit = Math.min(limit, previous.box.y0 - margin);
        if (!up && previous.box.y1 <= from) limit = Math.max(limit, previous.box.y1 + margin);
      }
      for (let i = 0; i < lines.length; i++) {
        if (inCaption[i] === ci) continue;
        if (!stops[i]) continue;
        const lb = boxes[i];
        if (xOverlapRatio(lb, searchX) < 0.25) continue;
        if (up) {
          if (lb.y0 >= from - 1) limit = Math.min(limit, lb.y0);
        } else if (lb.y1 <= from + 1) {
          limit = Math.max(limit, lb.y1);
        }
      }
      // 页眉页脚带整条排除：终点是页眉那行**文字**，可它下面还压着一条横线，
      // 不夹一下的话截图顶上会挂一根线（实测 样例 A 第 3、5 页）。
      const bandY0 = Math.max(up ? from : limit, opts.pageHeight * 0.06);
      const bandY1 = Math.min(up ? limit : from, opts.pageHeight * 0.94);
      if (bandY1 - bandY0 < 12) break;
      const band = makeBox(searchX0, bandY0, searchX1, bandY1);

      /* 纵横两个方向分开判：纵向要求「基本落在空隙带里」，横向只要求「与带子重叠过半」。
         横向也用 containedRatio 的话，横跨整栏的表格只有两成落在窄带里就被漏掉。 */
      const inBand = (b: Box, minY: number): boolean =>
        yContainedRatio(b, bandY0, bandY1) >= minY && xOverlapRatio(b, band) >= 0.5;
      const picked: Box[] = [];
      for (const b of opts.graphics) if (inBand(b, 0.5)) picked.push(b);
      for (const c of opts.clusters) if (inBand(c, 0.7)) picked.push(c);
      for (let i = 0; i < lines.length; i++) {
        // 终止扫描的那些行（正文、页眉页脚、别的图注）定义边界，自己不进区域
        if (inCaption[i] >= 0 || stops[i]) continue;
        /* 文字行要求整体落在带里，比图元严。文字绕图排版时，抽取层常把左边的正文
           和右边的图内标签并成一行（样例 A 第 1 页 12 行如此），这种行横向重叠过半、
           整体却大半在带外；按图元那套宽松判据收进来，并集立刻拉到版心左边。 */
        if (containedRatio(boxes[i], band) >= 0.6) picked.push(boxes[i]);
      }
      if (picked.length === 0) break;

      /* 只留与图注**连通**的那一段。
         空隙带的另一头常常还浮着别的块——样例 B 第 6 页 Fig. 3 上方就贴着一整段
         Algorithm 1 伪代码，它字号小、又被自己的框线聚类罩着，一行都算不上「正文」，
         扫描于是一路顶到页眉。所以带内元素还要按纵向连通性再筛一遍：从最靠近图注的
         那个元素起步，遇到超过 gapLimit 的空白就断开。gapLimit 取正文行距的两倍多，
         比图内子图之间的间距大、比浮动块之间的间距小。 */
      const gapLimit = Math.max(20, opts.bodyFontSize * 2.2);
      const ordered = [...picked].sort((a, b) => (up ? a.y0 - b.y0 : b.y1 - a.y1));
      const run: Box[] = [ordered[0]];
      let frontier = up ? ordered[0].y1 : ordered[0].y0;
      for (let k = 1; k < ordered.length; k++) {
        const e = ordered[k];
        const gap = up ? e.y0 - frontier : frontier - e.y1;
        if (gap > gapLimit) break;
        run.push(e);
        frontier = up ? Math.max(frontier, e.y1) : Math.min(frontier, e.y0);
      }

      const union = run.reduce(unionBox);
      let box = clampBox(clampBox(expandBox(union, margin, margin), band), page);
      // 留白不许压到邻居：绕图排版时正文离图只有两三点，6pt 边距会把半列字带进截图
      for (let i = 0; i < lines.length; i++) {
        if (inCaption[i] < 0 && !stops[i]) continue;
        const lb = boxes[i];
        if (lb.x1 <= union.x0) box.x0 = Math.max(box.x0, Math.min(union.x0, lb.x1 + 2));
        if (lb.x0 >= union.x1) box.x1 = Math.min(box.x1, Math.max(union.x1, lb.x0 - 2));
        if (lb.y1 <= union.y0) box.y0 = Math.max(box.y0, Math.min(union.y0, lb.y1 + 2));
        if (lb.y0 >= union.y1) box.y1 = Math.min(box.y1, Math.max(union.y1, lb.y0 - 2));
      }
      box = clampBox(box, page);
      region = { box, band, elements: picked.length };

      // 只在并集**顶到带边**时才往那一侧长，一点余量都不留：留了余量，绕图排版的
      // 正文右边缘就会一轮一轮被卷进来（实测 样例 A 第 1 页 Figure 1 左侧带出半列字）。
      const [nx0, nx1] = clampX(Math.min(searchX0, union.x0), Math.max(searchX1, union.x1));
      if (nx0 === searchX0 && nx1 === searchX1) break;
      searchX0 = nx0;
      searchX1 = nx1;
    }
    if (region) out.push({ caption: cap, ...region });
  }
  return out;
}

/**
 * 同一页里裁出的框互相高度重合时只留一个。
 * 保留先出现的那个，并把重合的并进去。
 */
export function dedupeRegions<T extends { box: Box }>(items: T[], threshold = 0.8): T[] {
  const out: T[] = [];
  for (const it of items) {
    const hit = out.find((o) => overlapRatio(o.box, it.box) >= threshold);
    if (hit) hit.box = unionBox(hit.box, it.box);
    else out.push({ ...it });
  }
  return out;
}
