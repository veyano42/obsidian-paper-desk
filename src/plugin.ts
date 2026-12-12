/* 插件编排：onload 里按「设置 → services → 设置页 → 功能命令」的顺序装配，
   onunload 关掉任务队列。功能本身都在 src/features/ 里，
   由 registerFeatures(plugin) 统一注册——加新功能只改 src/features/index.ts。 */

import { Notice, Platform, Plugin } from "obsidian";
import { DEFAULT_SETTINGS, PaperDeskSettingTab } from "./settings.ts";
import type { PaperDeskSettings } from "./settings.ts";
import { JobQueue } from "./services/jobs.ts";
import { NotesService } from "./services/notes.ts";
import { vaultBasePath } from "./services/desktop.ts";
import { initLog, logError, logFilePath, logInfo, shutdownLog } from "./services/log.ts";
import { registerFeatures } from "./features/index.ts";
import { registerDeskIcons } from "./core/desk-icons.ts";

export default class PaperDeskPlugin extends Plugin {
  settings: PaperDeskSettings = { ...DEFAULT_SETTINGS };
  notes!: NotesService;
  jobs!: JobQueue;

  async onload(): Promise<void> {
    registerDeskIcons();   // ribbon 入口用自绘的书桌图标
    await this.loadSettings();

    // 日志要在最早一步打开：后面每一步出问题都靠它留证据
    initLog(this.manifest.version, { vault: this.vaultPath });

    // 渲染进程里未捕获的 Promise 拒绝在控制台一闪而过，顺手也落一份盘
    this.registerDomEvent(window, "unhandledrejection", (e: PromiseRejectionEvent) => {
      const reason = e.reason as unknown;
      const text = reason instanceof Error ? reason.stack ?? reason.message : String(reason);
      if (typeof text === "string" && text.includes("paper-desk")) {
        logError("window", "未捕获的 Promise 拒绝", reason);
      }
    });

    this.notes = new NotesService(this.app, () => ({
      notesFolder: this.settings.notesFolder,
      templatePath: this.settings.templatePath,
    }));
    // 0.9.0 起队列里只剩导入与扫描两类快任务，串行即可
    this.jobs = new JobQueue(this, () => 1);

    this.addSettingTab(new PaperDeskSettingTab(this.app, this));

    registerFeatures(this);

    if (!Platform.isMobile) this.addCommand({
      id: "cancel-all",
      name: "取消全部 Paper Desk 任务",
      callback: () => {
        if (this.jobs.size === 0) {
          new Notice("当前没有正在跑的 Paper Desk 任务。");
          return;
        }
        this.jobs.cancelAllJobs();
      },
    });

    console.log("[paper-desk] 已加载 v" + this.manifest.version + "，日志：" + logFilePath());
    logInfo("session", "命令已注册", { log: logFilePath() });
  }

  onunload(): void {
    this.jobs?.dispose();
    shutdownLog();
  }

  async loadSettings(): Promise<void> {
    const stored = (await this.loadData()) as (Partial<PaperDeskSettings> & Record<string, unknown>) | null;
    this.settings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
    // 0.10.0 起没有 pdfFolder / attachmentsFolder（PDF 与图表都进资料文件夹），旧 data.json 里的键丢掉
    for (const stale of ["pdfFolder", "attachmentsFolder"]) {
      if (stale in (this.settings as unknown as Record<string, unknown>)) {
        delete (this.settings as unknown as Record<string, unknown>)[stale];
      }
    }
    if (!Array.isArray(this.settings.lastTasks)) this.settings.lastTasks = [...DEFAULT_SETTINGS.lastTasks];
    if (!Array.isArray(this.settings.groups)) this.settings.groups = [];
    if (!this.settings.series || typeof this.settings.series !== "object" || Array.isArray(this.settings.series)) this.settings.series = {};
    // 0.1.x 的默认倍率是 2，存进 data.json 后会一直压着新默认值；低于 3 在高分屏上必然发虚，
    // 这里一次性抬到当前默认值并写回（用户之后手动调低仍然生效，只是不会再低于 3）
    if (typeof this.settings.imageScale !== "number" || this.settings.imageScale < 3) {
      this.settings.imageScale = DEFAULT_SETTINGS.imageScale;
      await this.saveData(this.settings);
    }
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  /** 库根绝对路径，Finder 定位与图片路径用它。 */
  get vaultPath(): string {
    return vaultBasePath(this.app);
  }
}
