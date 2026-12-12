/* F6 扫描资料文件夹补建笔记。

   不弹文件选择器：遍历资料文件夹（含子文件夹）里的 PDF，挑出还没有笔记的，
   走 F1 的后半段（移进自己的子文件夹 → 建笔记骨架 → 抽资料）。 */

import { Notice, TFile, normalizePath } from "obsidian";
import type PaperDeskPlugin from "../plugin.ts";
import { enqueueImports } from "./import.ts";
import type { PdfSource } from "./import.ts";
import { pdfsMissingNotes } from "../core/paper-pipeline.ts";
import type { NoteIndexEntry } from "../core/paper-pipeline.ts";

/** 资料文件夹里的全部 PDF（含子文件夹），按路径排序。 */
function listPdfs(plugin: PaperDeskPlugin): TFile[] {
  const prefix = normalizePath(plugin.settings.materialsFolder) + "/";
  return plugin.app.vault
    .getFiles()
    .filter((f) => f.extension.toLowerCase() === "pdf" && f.path.startsWith(prefix))
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** notesFolder 里的笔记索引：文件名 + frontmatter 的 pdf 字段。 */
function noteIndex(plugin: PaperDeskPlugin): NoteIndexEntry[] {
  return plugin.notes.listPaperNotes().map((note) => {
    const fm = plugin.notes.getFrontmatter(note);
    const pdf = typeof fm.pdf === "string" && fm.pdf !== "" ? fm.pdf : null;
    return { basename: note.basename, pdfPath: pdf };
  });
}

/** 扫一遍资料文件夹，把没有笔记的 PDF 入队补建（命令与管理界面工具栏共用）。 */
export function runScan(plugin: PaperDeskPlugin): void {
  const pdfs = listPdfs(plugin);
  if (pdfs.length === 0) {
    new Notice(`「${plugin.settings.materialsFolder}」里没有 PDF。`);
    return;
  }
  const notes = noteIndex(plugin);
  const missing = new Set(
    pdfsMissingNotes(
      pdfs.map((f) => f.path),
      notes
    )
  );
  const targets = pdfs.filter((f) => missing.has(f.path));
  if (targets.length === 0) {
    new Notice(`${pdfs.length} 个 PDF 都已经有对应笔记了。`);
    return;
  }
  new Notice(`发现 ${targets.length} 个没有笔记的 PDF，开始补建。`);
  enqueueImports(
    plugin,
    targets.map((file) => ({ kind: "vault", file }) as PdfSource)
  );
}

export function registerScan(plugin: PaperDeskPlugin): void {
  plugin.addCommand({
    id: "scan-pdf-folder",
    name: "扫描资料文件夹补建笔记",
    callback: () => {
      runScan(plugin);
    },
  });
}
