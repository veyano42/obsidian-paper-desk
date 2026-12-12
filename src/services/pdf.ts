/* PDF 解析：文本抽取、纯文本渲染、图表区域检测、区域截图。

   pdf.js 由外部注入（PdfBackend），业务逻辑只写一份：
   - 运行时：Obsidian 内置的 pdf.js（`loadPdfJs()`）+ DOM canvas。本机 Obsidian 1.12.7 内置 5.3.34。
   - node 测试：pdfjs-dist@5.3.31 legacy 构建 + @napi-rs/canvas（见 tests/pdf-backend-node.ts）。
   版面算法全在 src/core/pdf-layout.ts，本文件只负责跟 pdf.js 打交道。

   坐标一律 PDF 用户空间（原点左下，y 向上）。 */

import {
  anchorFiguresByCaption,
  boxesIntersect,
  buildWordSet,
  clusterBoxes,
  containedRatio,
  dedupeRegions,
  detectGutter,
  estimateColumnWidth,
  expandBox,
  findCaptionFor,
  findCaptionSpans,
  isHorizontalRule,
  isPageFurniture,
  mergeCollinearRules,
  groupTableRules,
  joinHyphenated,
  linesToParagraphs,
  makeBox,
  mergeItemsToLines,
  mergeOverlapping,
  orderLines,
  overlapRatio,
  textLineBox,
  unionBox,
  boxArea,
  boxHeight,
  boxWidth,
  clampBox,
  median,
  weightedMedian,
} from "../core/pdf-layout.ts";
import type { Box, CaptionSpan, FigureKind, HyphenVocabulary, TextLine, TextPiece } from "../core/pdf-layout.ts";
import { requireObsidian } from "./desktop.ts";
import { logPdfExtract } from "./log.ts";

// ── 后端接口 ──────────────────────────────────────────────────────────

/** 画布抽象：DOM canvas 与 @napi-rs/canvas 都能套进来 */
export interface CanvasSurface {
  /** CanvasRenderingContext2D（两个实现的 API 交集足够用） */
  context: unknown;
  /** 编码成 PNG */
  toPngBytes(): Promise<ArrayBuffer>;
}

export interface PdfBackend {
  /** pdf.js 模块本体 */
  lib: PdfJsLike;
  createCanvas(width: number, height: number): CanvasSurface;
  /** 追加给 getDocument 的参数（node 侧要显式给 cMapUrl / standardFontDataUrl） */
  documentParams?: Record<string, unknown>;
}

/** 统一的 getDocument 参数：禁用 eval、不用系统字体，附加后端自带的参数。 */
function documentSource(backend: PdfBackend, bytes: ArrayBuffer): Record<string, unknown> {
  return {
    data: new Uint8Array(bytes.slice(0)),
    isEvalSupported: false,
    useSystemFonts: false,
    ...(backend.documentParams ?? {}),
  };
}

export interface PdfJsLike {
  getDocument(src: unknown): { promise: Promise<PdfDocumentLike> };
  OPS: Record<string, number>;
  Util: { transform(m1: number[], m2: number[]): number[] };
  version?: string;
}

export interface PdfDocumentLike {
  numPages: number;
  getPage(n: number): Promise<PdfPageLike>;
  destroy?(): Promise<void> | void;
  cleanup?(): void;
}

export interface ViewportLike {
  width: number;
  height: number;
  scale: number;
  convertToViewportPoint(x: number, y: number): number[];
}

export interface PdfPageLike {
  getViewport(params: { scale: number }): ViewportLike;
  getTextContent(): Promise<{ items: unknown[] }>;
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[] }>;
  render(params: Record<string, unknown>): { promise: Promise<void>; cancel?: () => void };
  cleanup?: () => void;
}

/** Obsidian 自带的 pdf.js 资源目录（obsidian.asar 里 `/lib/pdfjs/`，与它自己的阅读器同源）。
   不给这几个 URL 的话，中日韩编码的 PDF 会抽出乱码、缺字体的 PDF 会整页空白。 */
const OBSIDIAN_PDFJS_PARAMS = {
  cMapUrl: "/lib/pdfjs/cmaps/",
  cMapPacked: true,
  standardFontDataUrl: "/lib/pdfjs/standard_fonts/",
  wasmUrl: "/lib/pdfjs/wasm/",
};

/** 默认后端：Obsidian 内置 pdf.js + DOM canvas。只能在渲染进程里调。 */
export async function obsidianBackend(): Promise<PdfBackend> {
  // 这里**必须**走注入的 require，不能写 `await import("obsidian")`：
  // 插件是被 window.eval 成一个普通函数跑的，原生动态 import 解析不了裸说明符，
  // 会抛 TypeError: Failed to resolve module specifier 'obsidian'。详见 desktop.ts。
  const obsidian = requireObsidian();
  const loadPdfJs = obsidian.loadPdfJs as (() => Promise<unknown>) | undefined;
  if (typeof loadPdfJs !== "function") {
    throw new Error("Obsidian 没有提供 loadPdfJs()，无法解析 PDF。");
  }
  const lib = (await loadPdfJs()) as PdfJsLike;
  if (!lib || typeof lib.getDocument !== "function") {
    throw new Error("loadPdfJs() 返回的不是 pdf.js 模块。");
  }
  return {
    lib,
    documentParams: { ...OBSIDIAN_PDFJS_PARAMS },
    createCanvas(width: number, height: number): CanvasSurface {
      const canvas = document.createElement("canvas");
      // 只写 width/height（= 后备缓冲的**像素**数），绝不设 canvas.style：
      // 设了 style 就等于告诉浏览器「这些像素要显示成这么大」，Retina 上再乘一遍
      // devicePixelRatio，导出的位图分辨率反而由 CSS 决定。画布不入 DOM，也不会被布局碰到。
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("无法创建 2D 画布上下文。");
      return {
        context,
        toPngBytes(): Promise<ArrayBuffer> {
          return new Promise((resolve, reject) => {
            canvas.toBlob((blob) => {
              if (!blob) {
                reject(new Error("画布导出 PNG 失败。"));
                return;
              }
              void blob.arrayBuffer().then(resolve, reject);
            }, "image/png");
          });
        },
      };
    },
  };
}

let defaultBackend: Promise<PdfBackend> | null = null;

function resolveBackend(backend?: PdfBackend): Promise<PdfBackend> {
  if (backend) return Promise.resolve(backend);
  if (!defaultBackend) {
    // 失败的 Promise 不能留在缓存里：留着的话第一次没起来，之后每次都拿到同一个
    // 被 reject 的 Promise，用户重试、改设置全都无效，只能重载插件。
    defaultBackend = obsidianBackend().catch((e: unknown) => {
      defaultBackend = null;
      throw e;
    });
  }
  return defaultBackend;
}

// ── 数据结构 ──────────────────────────────────────────────────────────

export interface PdfPage {
  /** 1 起 */
  index: number;
  width: number;
  height: number;
  /** 已按栏与 y 排好序 */
  lines: TextLine[];
  pieces: TextPiece[];
  /** 是否判定为双栏 */
  twoColumn: boolean;
}

export interface PdfDoc {
  pageCount: number;
  pages: PdfPage[];
}

export interface FigureRegion {
  /** 1 起 */
  page: number;
  /** PDF 用户空间坐标 */
  bbox: Box;
  kind: FigureKind;
  /** 图注原文（未翻译），没找到则 undefined */
  caption?: string;
  /** 图注编号，如 "3" */
  label?: string;
  /** 依据：caption = 图注锚定（首选），raster = 位图对象，vector = 矢量路径聚类，rule = 表格线 */
  source: "caption" | "raster" | "vector" | "rule";
}

/** Caption geometry needs local columns, even on a mostly single-column page.
 * Rebuild only rows with separate left/right pieces; full-width text remains whole.
 * This avoids joining Table 1 and Figure 7 into one caption on a two-column page. */
export function figureLayoutLines(page: PdfPage): TextLine[] {
  if (!page.pieces?.length) return page.lines;
  const mid = page.width / 2;
  // A wrapped caption can sit just to the right of the page centre. Locate its
  // actual left edge; using the page centre merges the left prose into it.
  const rightCaption = page.pieces.find((p) => p.x > mid && /^(?:Figure|Fig\.?|Table)\s*(?:\d|[IVX]+\b|$)/i.test(p.str.trim()));
  const localGutter = rightCaption ? {x0: rightCaption.x - 5, x1: rightCaption.x - 2} : {x0: mid - 2, x1: mid + 2};
  const lines = mergeItemsToLines(page.pieces.filter((p) => p.str.trim() !== ""), undefined,
    detectGutter(page.pieces, page.width) ?? localGutter);
  // Keep spatial columns for continuation matching even when the page-wide
  // body is single-column; orderLines may deliberately collapse that distinction.
  return lines.map((l) => ({...l, column: l.x0 >= mid ? 1 : 0}))
    .sort((a,b) => a.column-b.column || b.y-a.y || a.x0-b.x0);
}

export interface PageGraphics {
  page: number;
  /** 位图对象的外接框 */
  rasters: Box[];
  /** 矢量路径的外接框 */
  vectors: Box[];
}

// ── 文本抽取 ──────────────────────────────────────────────────────────

interface RawTextItem {
  str?: unknown;
  width?: unknown;
  height?: unknown;
  transform?: unknown;
  fontName?: unknown;
}

function toPieces(items: unknown[]): TextPiece[] {
  const out: TextPiece[] = [];
  for (const raw of items) {
    const it = raw as RawTextItem;
    if (typeof it.str !== "string" || it.str === "") continue;
    const t = it.transform;
    if (!Array.isArray(t) || t.length < 6) continue;
    const fontSize = Math.hypot(Number(t[1]), Number(t[3])) || Math.abs(Number(t[3])) || 1;
    out.push({
      str: it.str,
      x: Number(t[4]),
      y: Number(t[5]),
      width: typeof it.width === "number" ? it.width : 0,
      fontSize,
      fontName: typeof it.fontName === "string" ? it.fontName : "",
    });
  }
  return out;
}

export interface ExtractOptions {
  /** 只抽这些页（1 起）。不传则全抽。 */
  pages?: number[];
  backend?: PdfBackend;
}

/** 抽出结构化的页 / 行 / 字号 / 坐标。 */
export async function extractPdf(bytes: ArrayBuffer, options: ExtractOptions = {}): Promise<PdfDoc> {
  const startedAt = Date.now();
  const backend = await resolveBackend(options.backend);
  const doc = await backend.lib.getDocument(documentSource(backend, bytes)).promise;
  try {
    const wanted =
      options.pages && options.pages.length > 0
        ? options.pages.filter((n) => n >= 1 && n <= doc.numPages)
        : Array.from({ length: doc.numPages }, (_, i) => i + 1);
    const pages: PdfPage[] = [];
    for (const n of wanted) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const pieces = toPieces(content.items);
      // 双栏页左右栏基线常常对齐，先找出栏间空白带，合并成行时按它切开
      const merged = mergeItemsToLines(pieces, undefined, detectGutter(pieces, viewport.width));
      const lines = orderLines(merged, viewport.width);
      pages.push({
        index: n,
        width: viewport.width,
        height: viewport.height,
        pieces,
        lines,
        twoColumn: lines.some((l) => l.column === 1),
      });
      page.cleanup?.();
    }
    logPdfExtract({
      requestedPages: options.pages ?? null,
      pageCount: doc.numPages,
      extractedPages: pages.length,
      lines: pages.reduce((n, p) => n + p.lines.length, 0),
      pieces: pages.reduce((n, p) => n + p.pieces.length, 0),
      chars: pages.reduce((n, p) => n + p.lines.reduce((m, l) => m + l.text.length, 0), 0),
      durationMs: Date.now() - startedAt,
    });
    return { pageCount: doc.numPages, pages };
  } finally {
    try {
      await doc.destroy?.();
    } catch {
      /* 忽略 */
    }
  }
}

export interface PlainTextOptions {
  /** 只输出这些页（1 起） */
  pages?: number[];
  /** 是否输出 `=== Page N ===` 分隔，默认 true */
  pageMarkers?: boolean;
  /** 字符上限，超出截断（元数据解析只喂前 8k） */
  maxChars?: number;
}

/** 按页 / 栏 / y 序拼成纯文本，段落之间空行，行末连字符合并。 */
export function toPlainText(doc: PdfDoc, options: PlainTextOptions = {}): string {
  const wanted = options.pages && options.pages.length > 0 ? new Set(options.pages) : null;
  const chunks: string[] = [];
  // 断词判据用全文词表（含没被选中的页），只在某一页断行的词也能判对
  const vocabulary = buildWordSet(doc.pages.flatMap((p) => p.lines.map((l) => l.text)));
  for (const page of doc.pages) {
    if (wanted && !wanted.has(page.index)) continue;
    const paragraphs = linesToParagraphs(page.lines, vocabulary);
    const head = options.pageMarkers === false ? "" : `=== Page ${page.index} ===\n\n`;
    chunks.push(head + paragraphs.join("\n\n"));
  }
  let text = chunks.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
  if (options.maxChars && text.length > options.maxChars) text = text.slice(0, options.maxChars);
  return text;
}

/** 跨行合并断字（供已有纯文本再处理时用） */
export function joinHyphenatedText(text: string): string {
  const lines = text.split("\n");
  const vocabulary = buildWordSet([text]);
  const out: string[] = [];
  for (const line of lines) {
    const prev = out[out.length - 1];
    const joined = prev !== undefined ? joinHyphenated(prev, line, vocabulary) : null;
    if (joined !== null) out[out.length - 1] = joined;
    else out.push(line);
  }
  return out.join("\n");
}

// ── 图形对象 ──────────────────────────────────────────────────────────

const IDENTITY = [1, 0, 0, 1, 0, 0];

function applyMatrix(m: number[], x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function boxFromCorners(points: [number, number][]): Box {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return makeBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
}

/** 遍历算子表，跟踪 CTM，收集位图与矢量路径的外接框。 */
export async function extractGraphics(
  bytes: ArrayBuffer,
  options: { pages?: number[]; backend?: PdfBackend } = {}
): Promise<PageGraphics[]> {
  const backend = await resolveBackend(options.backend);
  const { OPS, Util } = backend.lib;
  const doc = await backend.lib.getDocument(documentSource(backend, bytes)).promise;
  try {
    const wanted =
      options.pages && options.pages.length > 0
        ? options.pages.filter((n) => n >= 1 && n <= doc.numPages)
        : Array.from({ length: doc.numPages }, (_, i) => i + 1);
    const out: PageGraphics[] = [];
    const imageOps = new Set(
      [
        OPS.paintImageXObject,
        OPS.paintImageXObjectRepeat,
        OPS.paintInlineImageXObject,
        OPS.paintImageMaskXObject,
        OPS.paintJpegXObject,
      ].filter((v) => typeof v === "number")
    );

    for (const n of wanted) {
      const page = await doc.getPage(n);
      const list = await page.getOperatorList();
      let ctm = IDENTITY.slice();
      const stack: number[][] = [];
      const rasters: Box[] = [];
      const vectors: Box[] = [];

      for (let i = 0; i < list.fnArray.length; i++) {
        const fn = list.fnArray[i];
        const args = list.argsArray[i] as unknown;
        if (fn === OPS.save) {
          stack.push(ctm.slice());
        } else if (fn === OPS.restore) {
          ctm = stack.pop() ?? IDENTITY.slice();
        } else if (fn === OPS.transform) {
          if (Array.isArray(args) && args.length >= 6) ctm = Util.transform(ctm, args.map(Number));
        } else if (fn === OPS.paintFormXObjectBegin) {
          stack.push(ctm.slice());
          const a = args as unknown[];
          if (Array.isArray(a) && Array.isArray(a[0])) ctm = Util.transform(ctm, (a[0] as number[]).map(Number));
        } else if (fn === OPS.paintFormXObjectEnd) {
          ctm = stack.pop() ?? IDENTITY.slice();
        } else if (imageOps.has(fn)) {
          // 位图铺在单位正方形上，当前 CTM 决定它落在页面哪里
          rasters.push(
            boxFromCorners([
              applyMatrix(ctm, 0, 0),
              applyMatrix(ctm, 1, 0),
              applyMatrix(ctm, 0, 1),
              applyMatrix(ctm, 1, 1),
            ])
          );
        } else if (fn === OPS.constructPath) {
          const a = args as unknown[];
          const mm = a?.[2] as ArrayLike<number> | undefined;
          if (mm && mm.length >= 4) {
            const [minX, minY, maxX, maxY] = [Number(mm[0]), Number(mm[1]), Number(mm[2]), Number(mm[3])];
            if ([minX, minY, maxX, maxY].every((v) => Number.isFinite(v))) {
              vectors.push(
                boxFromCorners([
                  applyMatrix(ctm, minX, minY),
                  applyMatrix(ctm, maxX, minY),
                  applyMatrix(ctm, minX, maxY),
                  applyMatrix(ctm, maxX, maxY),
                ])
              );
            }
          }
        }
      }
      out.push({ page: n, rasters, vectors });
      page.cleanup?.();
    }
    return out;
  } finally {
    try {
      await doc.destroy?.();
    } catch {
      /* 忽略 */
    }
  }
}

// ── 图表区域检测 ──────────────────────────────────────────────────────

export interface DetectOptions {
  /** 区域面积至少占页面的比例，默认 0.012 */
  minAreaRatio?: number;
  /** 区域面积上限占比，默认 0.8。整页大小的位图基本都是版式底图 / 水印，不是插图。 */
  maxAreaRatio?: number;
  /** 区域最小宽/高（pt），默认 40 / 24 */
  minWidth?: number;
  minHeight?: number;
  /** 长宽比上限，默认 9。超过的是页边竖线、装订线一类。 */
  maxAspect?: number;
  /** 聚类间距（pt）：位图 6、矢量 14、表格线 6 */
  rasterGap?: number;
  vectorGap?: number;
}

const lineBox = textLineBox;

/**
 * 把落在区域里的文字并进来：坐标轴标签、表格单元格。
 * 只吸收「绝大部分已经在区域内」的行（minContain），否则会像滚雪球一样
 * 把标题、作者、整段正文一路吞进去——刊头图那次就是这么炸的。
 */
function absorbLines(box: Box, lines: TextLine[], minContain: number): Box {
  let result = box;
  for (let round = 0; round < 3; round++) {
    let changed = false;
    for (const l of lines) {
      const lb = lineBox(l);
      if (containedRatio(lb, result) < minContain) continue;
      const merged = unionBox(result, lb);
      if (boxArea(merged) > boxArea(result) + 0.5) {
        result = merged;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return result;
}

/**
 * 检测图 / 表区域。
 *
 * 主路径是**图注锚定 + 文本流空隙**（实现在 `core/pdf-layout.ts` 的
 * `anchorFiguresByCaption`）：图注行确定图表位置，向上（图）或向下（表）扫到最近一行
 * 正文为止的空白带就是纵向范围，带内所有图元与文字的并集就是裁剪框。
 * 多子图 (a)(b)(c) 横排因此天然并成一张，也不会像纯 bbox 聚类那样把半张图切掉。
 *
 * 辅路径是原来的 bbox 聚类（位图 XObject / 矢量路径簇 / 成组横线），两件事：
 * 1. 与锚定结果**取并集校正**——聚类框基本落在空隙带里时并进去；
 * 2. 没有图注的区域仍然只能靠它。
 *
 * 返回的 bbox **不包含**图注行——图注单独翻译。
 */
export function detectFigures(doc: PdfDoc, graphics: PageGraphics[], options: DetectOptions = {}): FigureRegion[] {
  const minAreaRatio = options.minAreaRatio ?? 0.012;
  const maxAreaRatio = options.maxAreaRatio ?? 0.8;
  const minWidth = options.minWidth ?? 40;
  const minHeight = options.minHeight ?? 24;
  const maxAspect = options.maxAspect ?? 9;
  const rasterGap = options.rasterGap ?? 6;
  const vectorGap = options.vectorGap ?? 14;
  // 有图注背书的区域放宽面积上限：整页大的插图是合法的，整页大的无名位图才是版式底图
  const captionedMaxAreaRatio = Math.max(maxAreaRatio, 0.92);

  const byPage = new Map<number, PageGraphics>();
  for (const g of graphics) byPage.set(g.page, g);

  const out: FigureRegion[] = [];
  // 图注续行也要还原断词，判据用全文词表
  const pageWords = buildWordSet(doc.pages.flatMap((p) => p.lines.map((l) => l.text)));
  const docFontSize = documentBodyFontSize(doc);
  for (const page of doc.pages) {
    const g = byPage.get(page.index);
    if (!g) continue;
    const pageBox = makeBox(0, 0, page.width, page.height);
    const pageArea = page.width * page.height;
    // 整页大小的位图是版式底图（ScienceDirect 之类的排版底纹）。必须在聚类**之前**剔除，
    // 否则它会把同页所有插图黏成一整页，真正的图反而检不出来。
    const keep = (b: Box): boolean =>
      !isPageFurniture(b, page.width, page.height) && boxArea(b) <= pageArea * maxAreaRatio;

    const rasters = g.rasters.filter(keep).filter((b) => boxArea(b) > 0);
    const allVectors = g.vectors.filter(keep).filter((b) => boxArea(b) >= 0);
    const rules = mergeCollinearRules(allVectors.filter(isHorizontalRule));
    const shapes = allVectors.filter((b) => !isHorizontalRule(b));
    const lines = figureLayoutLines(page);
    const spans = findCaptionSpans(lines, 12, rules);
    const spanAt = new Map(spans.map((s) => [s.index, s]));

    const candidates: { box: Box; source: FigureRegion["source"] }[] = [];

    for (const c of clusterBoxes(rasters, rasterGap)) {
      candidates.push({ box: c.box, source: "raster" });
    }
    for (const c of clusterBoxes(shapes, vectorGap)) {
      if (c.count < 3) continue;
      candidates.push({ box: c.box, source: "vector" });
    }
    // 表格：横线按 x 重叠成组，组内至少两条线；「Table N」标题行是硬分界，不跨过去合并
    for (const group of groupTableRules(rules, spans.map((s) => s.box))) {
      candidates.push({ box: group, source: "rule" });
    }

    // 把区域内的文字并进来（轴标签、单元格），再合并重叠的候选
    const grown = candidates.map((c) => ({
      ...c,
      box: clampBox(absorbLines(c.box, lines, c.source === "rule" ? 0.8 : 0.85), pageBox),
    }));
    const merged = mergeOverlapping(grown, 0.3);

    // ── 主路径：图注锚定 ──
    const anchored = anchorFiguresByCaption(lines, {
      pageWidth: page.width,
      pageHeight: page.height,
      bodyFontSize: docFontSize,
      columnWidth: estimateColumnWidth(lines),
      // 用吸收文字**之前**的聚类框（见 CaptionAnchorOptions.clusters 的注释）
      clusters: candidates.map((c) => c.box),
      graphics: [...rasters, ...shapes, ...rules],
      gutter: detectGutter(page.pieces, page.width),
      rules,
      rasters,
    });

    const pageOut: FigureRegion[] = [];
    const consumed = new Array<boolean>(merged.length).fill(false);
    for (const a of anchored) {
      let bbox = a.box;
      for (let i = 0; i < merged.length; i++) {
        const c = merged[i].box;
        /* 聚类框并进来校正锚定框，三个条件缺一不可：
           - 基本落在空隙带里（夹回带内，不会把正文吃进去）；
           - 贴着锚定框——空隙带另一头浮着的别的块（样例 B 第 6 页 Fig. 3 上方那段
             Algorithm 1 伪代码）同样整个落在带里，不加这条就会被并成同一张图；
           - 大半已经在锚定框里——这些聚类框是 `absorbLines` 吸过文字的，绕图排版时
             常常已经把旁边半列正文卷了进去，只「校正」大体重合的那些才安全
             （实测 样例 A 第 1 页 Figure 1 左边缘）。 */
        if (
          containedRatio(c, a.band) >= 0.7 &&
          containedRatio(c, a.box) >= 0.5 &&
          boxesIntersect(expandBox(a.box, 4, 4), c)
        ) {
          bbox = unionBox(bbox, c);
          consumed[i] = true;
        } else if (overlapRatio(c, a.box) > 0.35) {
          // 与锚定框大面积重合的聚类框（多半就是这张图切歪的版本）：丢掉，别再出一张
          consumed[i] = true;
        }
      }
      bbox = clampBox(clampBox(bbox, a.band), pageBox);
      if (boxWidth(bbox) < minWidth || boxHeight(bbox) < minHeight) continue;
      if (boxArea(bbox) > pageArea * captionedMaxAreaRatio) continue;
      pageOut.push({
        page: page.index,
        bbox,
        kind: a.caption.kind,
        caption: captionTextOf(a.caption, lines, pageWords),
        label: a.caption.label,
        source: "caption",
      });
    }

    // ── 辅路径：没有被锚定路径覆盖的聚类框（无图注区域的退化策略）──
    for (let i = 0; i < merged.length; i++) {
      if (consumed[i]) continue;
      const cand = merged[i];
      const b = cand.box;
      if (boxWidth(b) < minWidth || boxHeight(b) < minHeight) continue;
      if (boxArea(b) < pageArea * minAreaRatio) continue;
      if (boxArea(b) > pageArea * maxAreaRatio) continue;
      if (Math.max(boxWidth(b) / boxHeight(b), boxHeight(b) / boxWidth(b)) > maxAspect) continue;
      if (pageOut.some((r) => overlapRatio(r.bbox, b) > 0.2)) continue;
      const cap = findCaptionFor(b, lines);
      const span = cap ? spanAt.get(cap.index) : undefined;
      // Do not promote equations/paragraphs to figures just because fraction
      // rules form a rectangle. Uncaptioned vector/rule candidates need manual
      // extraction; genuine raster artwork can still be offered for review.
      if (!cap && cand.source !== "raster") continue;
      if (cap && pageOut.some((r) => r.kind === cap.kind && r.label === cap.label)) continue;
      // 首页顶部没有图注的宽块 = 期刊刊头（ELSEVIER logo + ScienceDirect 横幅），不是插图
      if (!cap && page.index === 1 && b.y1 > page.height * 0.88 && boxWidth(b) > page.width * 0.6) continue;
      // 没有图注的窄条：公式的分数线、页边竖线聚出来的假区域，里面全是正文
      if (!cap && cand.source !== "raster" && boxWidth(b) < page.width * 0.25) continue;
      // 图注行本身不进 bbox
      const bbox = span ? shrinkAwayFromCaption(b, span.box) : b;
      if (boxWidth(bbox) < minWidth || boxHeight(bbox) < minHeight) continue;
      pageOut.push({
        page: page.index,
        bbox,
        kind: cap ? cap.kind : cand.source === "rule" ? "table" : "figure",
        caption: span ? captionTextOf(span, lines, pageWords) : undefined,
        label: cap?.label,
        source: cand.source,
      });
    }

    // 相同 bbox 不得重复输出多张
    for (const r of dedupeRegions(pageOut.map((r) => ({ ...r, box: r.bbox })))) {
      const { box, ...rest } = r;
      out.push({ ...rest, bbox: box });
    }
  }
  return out.sort((a, b) => a.page - b.page || b.bbox.y1 - a.bbox.y1);
}

/** 图注行若被卷进了区域，把区域从那一侧收回去。 */
function shrinkAwayFromCaption(box: Box, caption: Box): Box {
  if (caption.y1 <= box.y0 + 1 || caption.y0 >= box.y1 - 1) return box; // 本来就在外面
  const centerCaption = (caption.y0 + caption.y1) / 2;
  const centerBox = (box.y0 + box.y1) / 2;
  if (centerCaption < centerBox) return { ...box, y0: Math.max(box.y0, caption.y1 + 2) };
  return { ...box, y1: Math.min(box.y1, caption.y0 - 2) };
}

/** 图注原文：把 span 覆盖的几行拼起来，行末连字符还原。 */
function captionTextOf(span: CaptionSpan, lines: TextLine[], vocabulary?: HyphenVocabulary): string {
  const parts: string[] = [];
  for (let i = span.index; i <= span.endIndex && i < lines.length; i++) {
    const text = lines[i].text;
    if (parts.length === 0) {
      parts.push(text);
      continue;
    }
    const joined = joinHyphenated(parts[parts.length - 1], text, vocabulary);
    if (joined !== null) parts[parts.length - 1] = joined;
    else parts.push(text);
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/** 页面的正文字号中位数，供上层判断标题层级。 */
export function bodyFontSize(page: PdfPage): number {
  return median(page.lines.map((l) => l.fontSize));
}

/**
 * 全文正文字号：按字符数加权的中位数，且跨页统计。
 * 单页的裸中位数在满是图的页面上会被坐标轴刻度带偏（见 `weightedMedian` 的注释）。
 */
export function documentBodyFontSize(doc: PdfDoc): number {
  const lines = doc.pages.flatMap((p) => p.lines);
  return weightedMedian(lines.map((l) => l.fontSize), lines.map((l) => l.text.length));
}

// ── 区域截图 ──────────────────────────────────────────────────────────

/** 单张截图的像素上限。scale 调太大时按比例回落，避免撑爆画布。 */
const MAX_REGION_PIXELS = 40_000_000;

/**
 * 把一页里的一块区域按 scale 倍渲染成 PNG。bbox 是 PDF 用户空间坐标。
 *
 * 清晰度上的三件事：
 * - 画布尺寸就是 `scale × 区域点数`，**不乘 `devicePixelRatio`**。DOM 后端里
 *   `canvas.width/height` 直接写像素、从不设 `canvas.style`，pdf.js 的 `page.render`
 *   也只认 viewport（它那个用到 `devicePixelRatio` 的 `OutputScale` 是阅读器的类，
 *   API 路径碰不到），所以不存在二次缩放。发虚的真正原因只是倍率太低。
 * - 裁剪原点取整：`transform` 里带小数位移会让整张图落在半个像素上，边缘一律发糊。
 * - PNG 无损：`toBlob(…, "image/png")` 不传 quality，别换成 jpeg。
 */
export async function renderRegion(
  bytes: ArrayBuffer,
  pageNumber: number,
  bbox: Box,
  scale = 4,
  backend?: PdfBackend
): Promise<ArrayBuffer> {
  const be = await resolveBackend(backend);
  const doc = await be.lib.getDocument(documentSource(be, bytes)).promise;
  try {
    const page = await doc.getPage(pageNumber);
    const area = Math.max(1, (bbox.x1 - bbox.x0) * (bbox.y1 - bbox.y0));
    const capped = Math.min(scale, Math.sqrt(MAX_REGION_PIXELS / area));
    const viewport = page.getViewport({ scale: Math.max(0.5, capped) });
    const topLeft = viewport.convertToViewportPoint(bbox.x0, bbox.y1);
    const bottomRight = viewport.convertToViewportPoint(bbox.x1, bbox.y0);
    // 取整后再算宽高：位移带小数的话整张图都渲染在半个像素上，边缘发糊
    const left = Math.floor(Math.min(topLeft[0], bottomRight[0]));
    const top = Math.floor(Math.min(topLeft[1], bottomRight[1]));
    const width = Math.max(1, Math.ceil(Math.max(topLeft[0], bottomRight[0])) - left);
    const height = Math.max(1, Math.ceil(Math.max(topLeft[1], bottomRight[1])) - top);

    const surface = be.createCanvas(width, height);
    const ctx = surface.context as {
      fillStyle: string;
      fillRect(x: number, y: number, w: number, h: number): void;
    };
    // PDF 页面本身是透明的，先铺白底，否则 PNG 在深色主题下看不清
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    await page.render({
      canvasContext: ctx,
      viewport,
      transform: [1, 0, 0, 1, -left, -top],
      background: "rgba(0,0,0,0)",
      intent: "print",
    }).promise;
    page.cleanup?.();
    return await surface.toPngBytes();
  } finally {
    try {
      await doc.destroy?.();
    } catch {
      /* 忽略 */
    }
  }
}

/** 整页截图（图表检测失败时的退化路径，规格书 §4 允许）。 */
export async function renderPage(
  bytes: ArrayBuffer,
  pageNumber: number,
  scale = 4,
  backend?: PdfBackend
): Promise<ArrayBuffer> {
  const be = await resolveBackend(backend);
  const doc = await be.lib.getDocument(documentSource(be, bytes)).promise;
  try {
    const page = await doc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1 });
    return await renderRegion(bytes, pageNumber, makeBox(0, 0, viewport.width, viewport.height), scale, be);
  } finally {
    try {
      await doc.destroy?.();
    } catch {
      /* 忽略 */
    }
  }
}
