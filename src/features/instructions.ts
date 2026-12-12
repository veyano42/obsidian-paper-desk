/* 生成处理指令：选论文、勾任务 → 从提示词笔记取段拼成一份指令 →
   复制到剪贴板，同时存一份到资料文件夹的「最近一次指令.txt」。

   纯逻辑在 src/core/instructions.ts；这里只有读笔记、弹窗、写剪贴板与文件。 */

import { Modal, Notice, Setting, TFile, normalizePath } from "obsidian";
import type { App } from "obsidian";
import type PaperDeskPlugin from "../plugin.ts";
import { TASKS, assembleInstructions, parsePromptNote } from "../core/instructions.ts";
import type { PaperVars } from "../core/instructions.ts";
import { LAST_INSTRUCTIONS_FILE, materialFolderFromPdfPath, materialPaths, FIGURES_FILE, TEXT_FILE } from "../core/material.ts";
import { safeTitle } from "../core/frontmatter.ts";
import { todayStamp } from "../core/paper-pipeline.ts";
import { logInfo, logWarn } from "../services/log.ts";

/** 一篇论文笔记 → 指令里要替换的变量。没有 pdf 字段时按标题推资料目录（还没导入的旧笔记）。 */
export function paperVarsFor(plugin: PaperDeskPlugin, note: TFile): PaperVars {
  const paper = plugin.notes.paperFromNote(note);
  const title = paper?.title ?? note.basename;
  const pdfPath = paper?.pdfPath ?? "";
  const folder = (pdfPath !== "" ? materialFolderFromPdfPath(pdfPath) : null) ?? materialPaths(plugin.settings.materialsFolder, safeTitle(title)).folder;
  return {
    title,
    notePath: note.path,
    materialFolder: folder,
    pdfPath: pdfPath !== "" ? pdfPath : `${folder}/${safeTitle(title)}.pdf`,
    textPath: `${folder}/${TEXT_FILE}`,
    figuresPath: `${folder}/${FIGURES_FILE}`,
  };
}

async function readPromptNote(plugin: PaperDeskPlugin): Promise<Map<string, string> | null> {
  const path = normalizePath(plugin.settings.promptNotePath);
  const file = plugin.app.vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    new Notice(`找不到提示词笔记：${path}。请在设置里指定。`, 10000);
    return null;
  }
  return parsePromptNote(await plugin.app.vault.cachedRead(file));
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    logWarn("instructions", "写剪贴板失败", { error: String(e) });
    return false;
  }
}

/** 拼指令、复制、落盘。tasks 为空时弹任务选择框。 */
export async function generateInstructions(plugin: PaperDeskPlugin, notes: TFile[], tasks?: string[]): Promise<void> {
  if (notes.length === 0) {
    new Notice("先勾选至少一篇论文。");
    return;
  }
  const chosen = tasks ?? (await pickTasks(plugin.app, plugin, notes.length));
  if (!chosen) return;
  if (chosen.length === 0) {
    new Notice("至少勾一项任务。");
    return;
  }
  plugin.settings.lastTasks = [...chosen];
  await plugin.saveSettings();

  const sections = await readPromptNote(plugin);
  if (!sections) return;
  const result = assembleInstructions({
    sections,
    papers: notes.map((n) => paperVarsFor(plugin, n)),
    tasks: chosen,
    today: todayStamp(),
  });
  if (result.missingTaskSections.length > 0) {
    new Notice(`提示词笔记里缺这些小节，对应任务已跳过：${result.missingTaskSections.join("、")}`, 12000);
  }

  const copied = await copyText(result.text);
  const savePath = normalizePath(`${plugin.settings.materialsFolder}/${LAST_INSTRUCTIONS_FILE}`);
  try {
    await plugin.notes.ensureFolder(plugin.settings.materialsFolder);
    await plugin.app.vault.adapter.write(savePath, result.text);
  } catch (e) {
    logWarn("instructions", "写最近一次指令失败", { path: savePath, error: String(e) });
  }
  logInfo("instructions", "已生成指令", { papers: notes.length, tasks: chosen, chars: result.text.length, copied });
  new Notice(
    (copied ? "指令已复制到剪贴板" : "剪贴板不可用，指令已存到文件") +
      `：${notes.length} 篇 × ${chosen.length} 项任务，${result.text.length} 字。副本在 ${savePath}`,
    10000
  );
}

/** 任务多选框，返回勾选的任务 id；取消返回 null。 */
function pickTasks(app: App, plugin: PaperDeskPlugin, paperCount: number): Promise<string[] | null> {
  return new Promise((resolve) => {
    new TaskPickModal(app, plugin.settings.lastTasks, paperCount, resolve).open();
  });
}

class TaskPickModal extends Modal {
  private selected: Set<string>;
  private paperCount: number;
  private done: (tasks: string[] | null) => void;
  private settled = false;

  constructor(app: App, initial: string[], paperCount: number, done: (tasks: string[] | null) => void) {
    super(app);
    this.selected = new Set(initial.length > 0 ? initial : TASKS.filter((t) => t.defaultOn).map((t) => t.id));
    this.paperCount = paperCount;
    this.done = done;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass("pd-tasks-modal");
    contentEl.createEl("h3", { text: `生成处理指令（${this.paperCount} 篇）` });
    contentEl.createEl("p", {
      cls: "pd-tasks-modal-hint",
      text: "勾选要让 Claude 做的任务。导入会改正题名，所以永远排第一；其余按顺序执行。",
    });
    for (const task of TASKS) {
      new Setting(contentEl)
        .setName(task.label)
        .setDesc(task.hint)
        .addToggle((t) =>
          t.setValue(this.selected.has(task.id)).onChange((v) => {
            if (v) this.selected.add(task.id);
            else this.selected.delete(task.id);
          })
        );
    }
    new Setting(contentEl)
      .addButton((b) => b.setButtonText("取消").onClick(() => this.close()))
      .addButton((b) =>
        b
          .setButtonText("复制指令")
          .setCta()
          .onClick(() => {
            this.settled = true;
            const order = TASKS.map((t) => t.id).filter((id) => this.selected.has(id));
            this.close();
            this.done(order);
          })
      );
  }

  onClose(): void {
    this.contentEl.empty();
    if (!this.settled) this.done(null);
  }
}

export function registerInstructions(plugin: PaperDeskPlugin): void {
  plugin.addCommand({
    id: "generate-instructions",
    name: "生成当前论文的处理指令",
    callback: () => {
      const paper = plugin.notes.findPaperForActiveFile();
      if (!paper) {
        new Notice("当前文件不是论文笔记或资料里的 PDF。");
        return;
      }
      void generateInstructions(plugin, [paper.note]);
    },
  });
}
