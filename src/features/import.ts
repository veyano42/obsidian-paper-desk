/* F1 导入论文 PDF（0.10.0）。

   步骤：选文件 → 复制 PDF 进资料文件夹 `<资料>/<文件名>/<文件名>.pdf` → 按模板建笔记骨架
   （标题暂用文件名，只从首页页眉抓 arXiv 编号）→ 抽取资料（正文.txt / 图表.json / fig-N.png）。
   不调任何模型：元数据、摘要、翻译、讲解由 Claude 按库里的《论文处理提示词》完成，
   改正题名时连资料文件夹一起改。 */

import { Notice, TFile, normalizePath } from "obsidian";
import type PaperDeskPlugin from "../plugin.ts";
import type { JobContext } from "../services/jobs.ts";
import { electronDialog, requireDesktop } from "../services/desktop.ts";
import { logError, logInfo, withLogHint } from "../services/log.ts";
import { extractPdf, toPlainText } from "../services/pdf.ts";
import { BUILTIN_TEMPLATE, buildNotePlan, fallbackMetadata, sniffArxivId, todayStamp } from "../core/paper-pipeline.ts";
import { materialPaths } from "../core/material.ts";
import { safeTitle } from "../core/frontmatter.ts";
import { extractMaterial } from "./material.ts";

/** 只抽前两页文本用来找 arXiv 页眉，够用即可 */
const MAX_TEXT_CHARS = 8000;

/** 要导入的 PDF：库外的绝对路径（F1），或库里已有的文件（F6 扫描）。 */
export type PdfSource =
  | { kind: "external"; path: string }
  | { kind: "vault"; file: TFile };

function sourceName(source: PdfSource): string {
  if (source.kind === "vault") return source.file.name;
  const idx = Math.max(source.path.lastIndexOf("/"), source.path.lastIndexOf("\\"));
  return idx >= 0 ? source.path.slice(idx + 1) : source.path;
}

function sourceKey(source: PdfSource): string {
  return source.kind === "vault" ? source.file.path : source.path;
}

/** 模板全文（含 frontmatter，去 callout 由 pipeline 负责）；读不到就用内置的同样内容。 */
async function readTemplate(plugin: PaperDeskPlugin): Promise<string> {
  try {
    const file = plugin.app.vault.getAbstractFileByPath(normalizePath(plugin.settings.templatePath));
    if (file instanceof TFile) {
      const raw = await plugin.app.vault.cachedRead(file);
      if (raw.trim() !== "") return raw;
    }
  } catch (e) {
    console.warn("[paper-desk] 模板读取失败，改用内置模板", e);
  }
  return BUILTIN_TEMPLATE;
}

async function readSourceBytes(plugin: PaperDeskPlugin, source: PdfSource): Promise<ArrayBuffer> {
  if (source.kind === "vault") return plugin.app.vault.readBinary(source.file);
  const { fs } = requireDesktop();
  const buf = fs.readFileSync(source.path);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

/**
 * 单个 PDF 的完整导入：复制进资料文件夹 → 建笔记骨架 → 抽资料。
 * 返回论文笔记（失败会抛，交给 JobQueue 汇总）。
 */
export async function importOnePdf(plugin: PaperDeskPlugin, source: PdfSource, ctx: JobContext): Promise<TFile> {
  const fileName = sourceName(source);
  const fallbackTitle = fileName.replace(/\.pdf$/i, "");
  const safeName = safeTitle(fallbackTitle);
  const paths = materialPaths(plugin.settings.materialsFolder, safeName);

  ctx.progress("读取 PDF…");
  const bytes = await readSourceBytes(plugin, source);

  ctx.progress("抽取前两页文本…");
  const head = await extractPdf(bytes, { pages: [1, 2] });
  const headText = toPlainText(head, { maxChars: MAX_TEXT_CHARS });
  const meta = fallbackMetadata(fallbackTitle, sniffArxivId(headText));

  // ── PDF 落进资料文件夹 ──
  ctx.progress("复制 PDF…");
  await plugin.notes.ensureFolder(paths.folder);
  const pdfPath = normalizePath(paths.pdf);
  let pdfFile = plugin.app.vault.getAbstractFileByPath(pdfPath);
  if (pdfFile instanceof TFile) {
    if (source.kind === "external") ctx.progress("资料文件夹里已有同名 PDF，复用…");
  } else if (source.kind === "vault" && source.file.path !== pdfPath) {
    // 库里其他位置的 PDF（扫描到的旧位置）：移进资料文件夹，不复制两份
    await plugin.app.fileManager.renameFile(source.file, pdfPath);
    pdfFile = plugin.app.vault.getAbstractFileByPath(pdfPath);
  } else if (source.kind === "external") {
    pdfFile = await plugin.app.vault.createBinary(pdfPath, bytes);
  } else {
    pdfFile = source.file;
  }
  if (!(pdfFile instanceof TFile)) throw new Error(`PDF 没有落到 ${pdfPath}`);

  // ── 笔记骨架 ──
  ctx.progress("写笔记…");
  const plan = buildNotePlan({
    meta,
    today: todayStamp(),
    notesFolder: plugin.settings.notesFolder,
    pdfPath,
    template: await readTemplate(plugin),
  });
  const { file, created } = await plugin.notes.createNoteFromTemplate(plan.title, plan.frontmatter, plan.noteText);
  logInfo("import", created ? "已建笔记" : "笔记已存在，只补空字段", { pdf: pdfPath, note: file.path, title: plan.title });
  if (!created) new Notice(`已有笔记「${plan.safeName}」，只补了空字段，正文没动。`, 8000);

  // ── 资料 ──
  const stats = await extractMaterial(plugin, pdfFile, paths.folder, ctx);
  const tail = stats.failed.length > 0 ? `，${stats.failed.length} 张截图失败（详情见日志）` : "";
  new Notice(`已导入「${plan.safeName}」：${stats.pages} 页，${stats.figures} 个图表${tail}。标题与摘要请用「生成处理指令」交给 Claude。`, 10000);
  return file;
}

/** 把一批 PDF 丢进任务队列。 */
export function enqueueImports(plugin: PaperDeskPlugin, sources: PdfSource[]): number {
  if (sources.length === 0) return 0;
  return plugin.jobs.enqueue(
    sources.map((source) => ({
      key: `import:${sourceKey(source)}`,
      title: sourceName(source),
      run: async (ctx: JobContext) => {
        await importOnePdf(plugin, source, ctx);
      },
    }))
  );
}

/** 弹系统文件选择器（可多选 PDF），然后入队。命令与管理界面工具栏共用。 */
export async function pickAndEnqueue(plugin: PaperDeskPlugin): Promise<void> {
  const dialog = electronDialog();
  if (!dialog) {
    logError("import", "拿不到 Electron dialog", new Error("electronDialog() 返回 null"));
    new Notice(
      withLogHint("打不开系统文件选择器（拿不到 Electron dialog）。可以先把 PDF 放进资料文件夹的子文件夹，再运行「扫描资料文件夹补建笔记」。"),
      12000
    );
    return;
  }
  logInfo("import", "打开文件选择器", { via: dialog.via });
  let picked: { canceled: boolean; filePaths: string[] };
  try {
    picked = await dialog.showOpenDialog({
      title: "选择要导入的论文 PDF",
      buttonLabel: "导入",
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
  } catch (e) {
    logError("import", "打开文件选择器失败", e, { via: dialog.via });
    new Notice(withLogHint(`打开文件选择器失败：${e instanceof Error ? e.message : String(e)}`), 12000);
    return;
  }
  logInfo("import", "文件选择器返回", { canceled: picked.canceled, count: picked.filePaths.length });
  if (picked.canceled || picked.filePaths.length === 0) return;
  const pdfs = picked.filePaths.filter((p) => /\.pdf$/i.test(p));
  if (pdfs.length === 0) {
    new Notice("没有选到 PDF 文件。");
    return;
  }
  enqueueImports(
    plugin,
    pdfs.map((path) => ({ kind: "external", path }) as PdfSource)
  );
}

export function registerImport(plugin: PaperDeskPlugin): void {
  plugin.addCommand({
    id: "import-pdf",
    name: "导入论文 PDF",
    callback: () => {
      void pickAndEnqueue(plugin);
    },
  });
}
