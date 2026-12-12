/* Paper Desk 自检：把「在真实 Obsidian 环境里能不能跑」的每一环单独敲一遍，
   逐行显示 ✓/✗ 与原因，结果同时写进日志。

   为什么需要它：0.1.0 的导入功能在开发机的 node 测试里全绿，一进 Obsidian
   就死在 `await import("obsidian")` 上——渲染进程与 node 的差别，只有在渲染进程里
   跑一遍才看得见。这条命令就是那一遍。 */

import { Modal, Notice, TFile, normalizePath } from "obsidian";
import type { App } from "obsidian";
import type PaperDeskPlugin from "../plugin.ts";
import { desktopModules, electronDialog } from "../services/desktop.ts";
import { logFilePath, logInfo, logWarn } from "../services/log.ts";
import { extractPdf, obsidianBackend, toPlainText } from "../services/pdf.ts";
import { formatCheckLine, previewText, summarizeChecks } from "../core/selfcheck.ts";
import type { CheckResult, CheckStatus } from "../core/selfcheck.ts";

/** 一项检查：跑出 { status, detail }，抛异常算失败。 */
interface Check {
  name: string;
  run(): Promise<{ status: CheckStatus; detail: string }>;
}

function errText(e: unknown): string {
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e);
}

function buildChecks(plugin: PaperDeskPlugin): Check[] {
  const settings = plugin.settings;

  return [
    {
      name: "桌面模块（fs / path / child_process）",
      async run() {
        const m = desktopModules();
        if (!m) return { status: "fail" as const, detail: "拿不到 Node 内置模块，插件只能在桌面端跑。" };
        return { status: "ok" as const, detail: `Node ${process.versions.node}` };
      },
    },

    {
      name: "Electron 文件选择器",
      async run() {
        // 只检查对象在不在，不真的弹窗
        const dialog = electronDialog();
        if (!dialog) {
          return {
            status: "fail" as const,
            detail: "拿不到 dialog（@electron/remote / electron.remote / electron.dialog 都没有）。",
          };
        }
        return { status: "ok" as const, detail: `可用，走 ${dialog.via}` };
      },
    },

    {
      name: "PDF.js（loadPdfJs）",
      async run() {
        const prefix = normalizePath(settings.materialsFolder) + "/";
        const pdfs = plugin.app.vault
          .getFiles()
          .filter((f): f is TFile => f instanceof TFile && f.extension === "pdf" && f.path.startsWith(prefix));
        if (pdfs.length === 0) {
          // 没 PDF 也要确认 pdf.js 本身拿得到——这正是 0.1.0 炸掉的那一步
          const backend = await obsidianBackend();
          const version = typeof backend.lib.version === "string" ? backend.lib.version : "未知版本";
          return { status: "ok" as const, detail: `pdf.js ${version}；PDF 文件夹里没有 PDF，跳过抽取。` };
        }
        const sample = pdfs[0];
        const bytes = await plugin.app.vault.readBinary(sample);
        const doc = await extractPdf(bytes, { pages: [1] });
        const head = previewText(toPlainText(doc, { pages: [1], pageMarkers: false }), 100);
        if (head === "") {
          return { status: "fail" as const, detail: `${sample.name} 首页抽不出文字（扫描件？）。` };
        }
        return { status: "ok" as const, detail: `${sample.name}（共 ${doc.pageCount} 页）首页：${head}` };
      },
    },

    {
      name: "论文笔记模板",
      async run() {
        const path = normalizePath(settings.templatePath);
        const file = plugin.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) {
          return { status: "fail" as const, detail: `找不到 ${path}，会退回内置模板。` };
        }
        const raw = await plugin.app.vault.cachedRead(file);
        return { status: "ok" as const, detail: `${path}（${raw.length} 字符）` };
      },
    },

    {
      name: "目标文件夹",
      async run() {
        const wanted = [settings.notesFolder, settings.materialsFolder];
        const created: string[] = [];
        const failed: string[] = [];
        for (const raw of wanted) {
          const path = normalizePath(raw);
          if (plugin.app.vault.getAbstractFileByPath(path)) continue;
          try {
            await plugin.notes.ensureFolder(path);
            if (plugin.app.vault.getAbstractFileByPath(path)) created.push(path);
            else failed.push(path);
          } catch (e) {
            failed.push(`${path}（${errText(e)}）`);
          }
        }
        if (failed.length > 0) return { status: "fail" as const, detail: `建不出来：${failed.join("、")}` };
        const detail = created.length > 0 ? `已补建：${created.join("、")}` : `都在：${wanted.join("、")}`;
        return { status: "ok" as const, detail };
      },
    },

    {
      name: "日志文件",
      async run() {
        const path = logFilePath();
        if (path === "") return { status: "fail" as const, detail: "拿不到日志路径（桌面模块不可用）。" };
        const m = desktopModules();
        let size = 0;
        try {
          size = m ? m.fs.statSync(path).size : 0;
        } catch {
          /* 还没写过，size 留 0 */
        }
        return { status: "ok" as const, detail: `${path}（${(size / 1024).toFixed(1)} KB）` };
      },
    },
  ];
}

class SelfCheckModal extends Modal {
  private plugin: PaperDeskPlugin;
  private results: CheckResult[] = [];
  private rows: HTMLElement[] = [];
  private summaryEl: HTMLElement | null = null;
  private closed = false;

  constructor(app: App, plugin: PaperDeskPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("pd-selfcheck");
    contentEl.createEl("h3", { text: "Paper Desk 自检" });
    contentEl.createEl("p", {
      text: "逐项敲一遍真实运行环境；结果同时写进日志文件。",
      cls: "pd-selfcheck-intro",
    });

    const list = contentEl.createDiv({ cls: "pd-selfcheck-list" });
    const checks = buildChecks(this.plugin);
    this.results = checks.map((c) => ({ name: c.name, status: "pending" as CheckStatus, detail: "运行中…" }));
    this.rows = this.results.map((r) => {
      const row = list.createDiv({ cls: "pd-selfcheck-row is-pending" });
      row.setText(formatCheckLine(r));
      return row;
    });
    this.summaryEl = contentEl.createDiv({ cls: "pd-selfcheck-summary" });
    this.summaryEl.setText(summarizeChecks(this.results).text);

    void this.runAll(checks);
  }

  onClose(): void {
    this.closed = true;
    this.contentEl.empty();
  }

  private async runAll(checks: Check[]): Promise<void> {
    logInfo("selfcheck", "开始自检", { version: this.plugin.manifest.version });
    for (let i = 0; i < checks.length; i++) {
      let outcome: { status: CheckStatus; detail: string };
      try {
        outcome = await checks[i].run();
      } catch (e) {
        outcome = { status: "fail", detail: previewText(errText(e), 300) };
      }
      this.results[i] = { name: checks[i].name, ...outcome };
      const line = formatCheckLine(this.results[i]);
      if (outcome.status === "fail") logWarn("selfcheck", line);
      else logInfo("selfcheck", line);
      if (this.closed) continue; // 用户关掉了框，剩下的照跑照记日志，只是不再写 DOM
      const row = this.rows[i];
      row.removeClass("is-pending");
      row.addClass(`is-${outcome.status}`);
      row.setText(line);
      this.summaryEl?.setText(summarizeChecks(this.results).text);
    }
    const summary = summarizeChecks(this.results);
    logInfo("selfcheck", summary.text, { log: logFilePath() });
    if (!this.closed) this.summaryEl?.setText(`${summary.text}　日志：${logFilePath()}`);
    new Notice(summary.text, summary.passed ? 6000 : 12000);
  }
}

/** 打开自检框（命令与管理界面工具栏共用）。 */
export function openSelfCheck(plugin: PaperDeskPlugin): void {
  new SelfCheckModal(plugin.app, plugin).open();
}

export function registerSelfCheck(plugin: PaperDeskPlugin): void {
  plugin.addCommand({
    id: "self-check",
    name: "Paper Desk 自检",
    callback: () => {
      openSelfCheck(plugin);
    },
  });
}
