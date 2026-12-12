/* 资料文件夹：一篇论文的原文、正文文本、图表都放在
   `<资料文件夹>/<安全标题>/` 里——`<安全标题>.pdf`、`正文.txt`、`图表.json`、`fig-N.png`。
   删论文就是删这一个文件夹；Claude 处理时读 `正文.txt` 而不是 PDF。

   这里只有路径与内容的纯函数，读写文件在 src/features/material.ts。 */

import { buildTranslationSource } from "./chunking.ts";
import type { SourceDoc, SourceFigure } from "./chunking.ts";

export const TEXT_FILE = "正文.txt";
export const FIGURES_FILE = "图表.json";
export const LAST_INSTRUCTIONS_FILE = "最近一次指令.txt";

/** `=== 参考文献 ===` 之后是原文参考文献，Claude 翻译时不译、原样折叠附上 */
export const REFERENCES_MARKER = "=== 参考文献（原文，不翻译） ===";

export interface MaterialPaths {
  /** `<资料文件夹>/<安全标题>` */
  folder: string;
  pdf: string;
  text: string;
  figures: string;
}

function trimSlashes(p: string): string {
  return (p ?? "").replace(/^\/+/, "").replace(/\/+$/, "");
}

export function materialFolder(materialsRoot: string, safeName: string): string {
  return `${trimSlashes(materialsRoot)}/${safeName}`;
}

export function materialPaths(materialsRoot: string, safeName: string): MaterialPaths {
  const folder = materialFolder(materialsRoot, safeName);
  return {
    folder,
    pdf: `${folder}/${safeName}.pdf`,
    text: `${folder}/${TEXT_FILE}`,
    figures: `${folder}/${FIGURES_FILE}`,
  };
}

export function figureFileName(n: number): string {
  return `fig-${n}.png`;
}

/** 从笔记 frontmatter 的 pdf 路径反推资料文件夹：`a/b/<x>/<x>.pdf` → `a/b/<x>` */
export function materialFolderFromPdfPath(pdfPath: string): string | null {
  const clean = trimSlashes(pdfPath);
  const idx = clean.lastIndexOf("/");
  if (idx < 0) return null;
  return clean.slice(0, idx);
}

export interface FigureEntry {
  /** 占位符编号 = 文件名里的 N */
  n: number;
  file: string;
  page: number;
  kind: "figure" | "table";
  /** 图注里的编号，如 "3"；没有就空串 */
  label: string;
  /** 图注原文；没有就空串 */
  caption: string;
  bbox: SourceFigure["bbox"];
  review: "unreviewed" | "verified";
  renderStatus?: "ready" | "failed";
}

export interface MaterialContent {
  /** `正文.txt` 的全文：页标记 + 带占位符的正文 + 参考文献 */
  text: string;
  /** `图表.json` 的对象 */
  figures: { generatedAt: string; scale: number; figures: FigureEntry[] };
  /** 要渲染的图表，按 n 升序 */
  toRender: { n: number; figure: SourceFigure }[];
  paragraphCount: number;
  droppedFigures: number;
}

/**
 * 组装资料内容：正文带 `=== Page N ===` 与 `[[FIGURE:N]]`，参考文献放在末尾的标记之后；
 * 图表清单按占位符编号排列。渲染 PNG 由调用方按 `toRender` 逐个做。
 */
export function buildMaterial(
  doc: SourceDoc,
  figures: SourceFigure[],
  options: { scale: number; now?: Date }
): MaterialContent {
  const source = buildTranslationSource(doc, figures, { pageMarkers: true });
  const entries: FigureEntry[] = source.figures.map((p) => ({
    n: p.n,
    file: figureFileName(p.n),
    page: p.figure.page,
    kind: p.figure.kind,
    label: p.figure.label ?? "",
    caption: (p.figure.caption ?? "").trim(),
    bbox: {...p.figure.bbox},
    review: p.figure.review ?? "unreviewed",
  }));
  const refs = source.references.trim();
  const text = refs === "" ? `${source.text}\n` : `${source.text}\n\n${REFERENCES_MARKER}\n\n${refs}\n`;
  return {
    text,
    figures: {
      generatedAt: (options.now ?? new Date()).toISOString(),
      scale: options.scale,
      figures: entries,
    },
    toRender: source.figures.map((p) => ({ n: p.n, figure: p.figure })),
    paragraphCount: source.paragraphCount,
    droppedFigures: source.droppedFigures,
  };
}
