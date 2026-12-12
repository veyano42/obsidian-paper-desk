/* 资料抽取：把一篇论文的 PDF 抽成 `正文.txt`（页标记 + 图表占位符 + 参考文献）、
   `图表.json`、`fig-N.png`，全部放进它的资料文件夹。导入时自动跑一遍，行菜单「重新抽取资料」
   可以重跑（同名覆盖）。

   PNG 走 `adapter.writeBinary` 并把 mtime 往回拨 5 秒：Attachment Management 会把「刚创建 1 秒内」
   的图片排队改名，一旦有笔记引用就按 `${notename}-img` 重命名。 */

import { Notice, TFile, normalizePath } from "obsidian";
import type PaperDeskPlugin from "../plugin.ts";
import type { JobContext } from "../services/jobs.ts";
import { logInfo, logWarn } from "../services/log.ts";
import { detectFigures, extractGraphics, extractPdf, renderRegion } from "../services/pdf.ts";
import {
  FIGURES_FILE,
  TEXT_FILE,
  buildMaterial,
  figureFileName,
  materialFolderFromPdfPath,
  materialPaths,
} from "../core/material.ts";
import { FIGURE_OVERRIDES_FILE, parseFigureOverrides, pdfFingerprint } from "../core/figure-review.ts";
import { safeTitle } from "../core/frontmatter.ts";

export interface MaterialStats {
  pages: number;
  paragraphs: number;
  figures: number;
  /** 截图失败、被跳过的图表编号 */
  failed: number[];
  droppedFigures: number;
}

/**
 * 对指定 PDF 抽资料，写进 `folder`（已存在的同名文件覆盖）。
 * `safeName` 只用来组 PDF 名字的校验，文件夹路径由调用方给。
 */
export async function extractMaterial(
  plugin: PaperDeskPlugin,
  pdf: TFile,
  folder: string,
  ctx?: JobContext
): Promise<MaterialStats> {
  const progress = (t: string): void => ctx?.progress(t);
  const adapter = plugin.app.vault.adapter;
  const scale = plugin.settings.imageScale;
  const cleanFolder = normalizePath(folder);
  await plugin.notes.ensureFolder(cleanFolder);

  progress("读取 PDF…");
  const bytes = await plugin.app.vault.readBinary(pdf);
  progress("抽取正文…");
  const doc = await extractPdf(bytes);
  progress("检测图表…");
  const overridePath = `${cleanFolder}/${FIGURE_OVERRIDES_FILE}`;
  const figures = await adapter.exists(overridePath)
    ? parseFigureOverrides(await adapter.read(overridePath), await pdfFingerprint(bytes), doc)
    : detectFigures(doc, await extractGraphics(bytes));
  const material = buildMaterial(doc, figures, { scale });

  const failed: number[] = [];
  let i = 0;
  for (const item of material.toRender) {
    if (ctx?.signal.aborted) throw new Error("已取消");
    i++;
    progress(`截图 ${i}/${material.toRender.length}…`);
    try {
      const png = await renderRegion(bytes, item.figure.page, item.figure.bbox, scale);
      if (png.byteLength === 0) throw new Error("空图");
      await adapter.writeBinary(`${cleanFolder}/${figureFileName(item.n)}`, png, { mtime: Date.now() - 5000 });
    } catch (e) {
      failed.push(item.n);
      logWarn("material", "截图失败", { folder: cleanFolder, n: item.n, page: item.figure.page, error: String(e) });
    }
  }

  // A previous PNG may still exist after a failed overwrite. Never silently
  // present that stale file as a successful extraction.
  for (const entry of material.figures.figures) {
    entry.renderStatus = failed.includes(entry.n) ? "failed" : "ready";
  }
  if (failed.length) throw new Error(`图表 ${failed.join("、")} 截图失败，正文和清单未发布。请重试。`);
  progress("写入正文与图表清单…");
  await adapter.write(`${cleanFolder}/${TEXT_FILE}`, material.text);
  await adapter.write(`${cleanFolder}/${FIGURES_FILE}`, JSON.stringify(material.figures, null, 2) + "\n");

  const stats: MaterialStats = {
    pages: doc.pageCount,
    paragraphs: material.paragraphCount,
    figures: material.toRender.length - failed.length,
    failed,
    droppedFigures: material.droppedFigures,
  };
  logInfo("material", "资料已抽取", { folder: cleanFolder, ...stats });
  return stats;
}

/** 从一篇论文笔记出发重新抽取：按 frontmatter 的 pdf 路径找资料文件夹。 */
export function runReextractForFile(plugin: PaperDeskPlugin, note: TFile): void {
  const paper = plugin.notes.paperFromNote(note);
  if (!paper || !paper.pdf) {
    new Notice(`「${note.basename}」的 frontmatter 里没有可用的 pdf 路径。`);
    return;
  }
  const pdf = paper.pdf;
  const folder = materialFolderFromPdfPath(pdf.path) ?? materialPaths(plugin.settings.materialsFolder, safeTitle(paper.title)).folder;
  plugin.jobs.enqueue([
    {
      key: `material:${note.path}`,
      title: `抽取资料 ${paper.title}`,
      run: async (ctx) => {
        const stats = await extractMaterial(plugin, pdf, folder, ctx);
        const tail = stats.failed.length > 0 ? `，${stats.failed.length} 张截图失败` : "";
        new Notice(`资料已更新：${stats.pages} 页，${stats.figures} 个图表${tail}。自动检测的图片仍需对照 PDF 核对。`, 8000);
      },
    },
  ]);
}

export function registerMaterial(plugin: PaperDeskPlugin): void {
  plugin.addCommand({
    id: "reextract-material",
    name: "重新抽取当前论文的资料",
    callback: () => {
      const paper = plugin.notes.findPaperForActiveFile();
      if (!paper) {
        new Notice("当前文件不是论文笔记或资料里的 PDF。");
        return;
      }
      runReextractForFile(plugin, paper.note);
    },
  });
}
