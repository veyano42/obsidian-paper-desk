/* 库内笔记的读写：frontmatter 只填空字段、按模板建笔记、从活动文件反查论文。
   frontmatter 一律走 `app.fileManager.processFrontMatter`，不自己拼 YAML。 */

import { TFile, normalizePath } from "obsidian";
import type { App } from "obsidian";
import { linkTargetFromPath, safeTitle } from "../core/frontmatter.ts";

export interface PaperRef {
  /** 论文笔记 */
  note: TFile;
  /** frontmatter 里的 pdf（库内相对路径），没有则 null */
  pdfPath: string | null;
  /** PDF 文件对象，找不到则 null */
  pdf: TFile | null;
  title: string;
}

export interface NotesOptions {
  notesFolder: string;
  templatePath: string;
}

export class NotesService {
  private app: App;
  private options: () => NotesOptions;

  constructor(app: App, options: () => NotesOptions) {
    this.app = app;
    this.options = options;
  }

  /** 确保文件夹存在（逐级创建）。 */
  async ensureFolder(path: string): Promise<void> {
    const clean = normalizePath(path);
    if (clean === "" || clean === "/") return;
    const parts = clean.split("/");
    let acc = "";
    for (const part of parts) {
      acc = acc === "" ? part : `${acc}/${part}`;
      if (!this.app.vault.getAbstractFileByPath(acc)) {
        try {
          await this.app.vault.createFolder(acc);
        } catch {
          /* 并发或已存在 */
        }
      }
    }
  }

  /**
   * 只填空字段：已有的非空值一律不动，用户自己加的字段（zotero_key 等）也保留。
   * 返回真正写进去的字段名。
   */
  async fillEmptyFrontmatter(file: TFile, data: Record<string, unknown>): Promise<string[]> {
    const written: string[] = [];
    await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(data)) {
        if (value === undefined || value === null || value === "") continue;
        if (Array.isArray(value) && value.length === 0) continue;
        const existing = fm[key];
        const empty =
          existing === undefined ||
          existing === null ||
          existing === "" ||
          (Array.isArray(existing) && existing.length === 0);
        if (!empty) continue;
        fm[key] = value;
        written.push(key);
      }
    });
    return written;
  }

  /** 强制覆盖指定字段（F2 用户勾了「覆盖」时才走这条）；值为 null 表示把字段删掉。 */
  async setFrontmatter(file: TFile, data: Record<string, unknown>): Promise<void> {
    await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(data)) {
        if (value === undefined) continue;
        if (value === null) delete fm[key];
        else fm[key] = value;
      }
    });
  }

  getFrontmatter(file: TFile): Record<string, unknown> {
    return this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
  }

  /**
   * 「当前论文」解析（规格书 §1.1）：
   * - 活动文件是 .md 且 frontmatter 有 pdf → 用它
   * - 活动文件是 .pdf → 按文件名反查同名笔记（资料文件夹里的 PDF 与笔记同名）
   * 找不到返回 null，由调用方给 Notice，不抛异常。
   */
  findPaperForActiveFile(): PaperRef | null {
    const active = this.app.workspace.getActiveFile();
    if (!active) return null;
    if (active.extension === "md") return this.paperFromNote(active);
    if (active.extension === "pdf") {
      const { notesFolder } = this.options();
      const notePath = normalizePath(`${notesFolder}/${active.basename}.md`);
      const note = this.app.vault.getAbstractFileByPath(notePath);
      if (note instanceof TFile) return this.paperFromNote(note);
      return null;
    }
    return null;
  }

  paperFromNote(note: TFile): PaperRef | null {
    const fm = this.getFrontmatter(note);
    const pdfPath = typeof fm.pdf === "string" && fm.pdf !== "" ? normalizePath(fm.pdf) : null;
    const pdf = pdfPath ? this.app.vault.getAbstractFileByPath(pdfPath) : null;
    const title = typeof fm.title === "string" && fm.title !== "" ? fm.title : note.basename;
    return {
      note,
      pdfPath,
      pdf: pdf instanceof TFile ? pdf : null,
      title,
    };
  }

  /** 论文笔记文件夹里所有 .md（排除「… 中文翻译」产物）。 */
  listPaperNotes(): TFile[] {
    const { notesFolder } = this.options();
    const prefix = normalizePath(notesFolder) + "/";
    return this.app.vault
      .getMarkdownFiles()
      .filter((f) => f.path.startsWith(prefix))
      .filter((f) => !f.basename.endsWith(" 中文翻译"));
  }

  /** 模板正文（去掉 frontmatter 与「建好笔记后删掉」的提示块）。 */
  async templateBody(): Promise<string> {
    const { templatePath } = this.options();
    const file = this.app.vault.getAbstractFileByPath(normalizePath(templatePath));
    if (!(file instanceof TFile)) return "## 摘要\n";
    const raw = await this.app.vault.cachedRead(file);
    const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/, "");
    // 提示块要整块删掉：`> [!note]` 那一行加上后面所有以 `>` 开头的续行
    // （多行模式下 `$` 匹配行尾，只写 `[\s\S]*?(?=…|$)` 会只删掉第一行）
    return body.replace(/^>[ \t]?\[!\w+\][^\n]*(?:\n>[^\n]*)*\n?/gm, "").replace(/^\n+/, "");
  }

  /**
   * 按模板建论文笔记。同名已存在时不覆盖，返回既有文件。
   * frontmatter 交给 processFrontMatter 写，正文用模板 + 传入的 body。
   */
  async createNoteFromTemplate(
    title: string,
    frontmatter: Record<string, unknown>,
    body?: string
  ): Promise<{ file: TFile; created: boolean }> {
    const { notesFolder } = this.options();
    await this.ensureFolder(notesFolder);
    const name = safeTitle(title);
    const path = normalizePath(`${notesFolder}/${name}.md`);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
      await this.fillEmptyFrontmatter(existing, frontmatter);
      return { file: existing, created: false };
    }
    const template = body ?? (await this.templateBody());
    const file = await this.app.vault.create(path, template.trimStart());
    await this.fillEmptyFrontmatter(file, frontmatter);
    return { file, created: true };
  }

  /** 读整份 PDF 字节。 */
  async readPdfBytes(file: TFile): Promise<ArrayBuffer> {
    return this.app.vault.readBinary(file);
  }

  /** `[[…]]` 用的链接目标 */
  linkTarget(file: TFile): string {
    return linkTargetFromPath(file.path);
  }
}
