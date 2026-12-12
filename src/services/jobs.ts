/* 任务队列：追加、去重、按 key 取消、取消全部、单个失败不中断、结束汇总。
   0.3.0 起支持并行：同时最多跑 `concurrency()` 项（设置里的「并行任务数」），
   每一项各自持有 AbortController 与步骤文案。
   进度双通道：
   常驻可点击取消的 Notice + 状态栏文字，同一份文案同步刷新；并行时状态栏只显示
   「进行中 N 项」加第一项的步骤，逐项的细节在管理界面底部任务栏里看。 */

import { Notice } from "obsidian";
import type { Plugin } from "obsidian";
import { logError, logInfo, logWarn, withLogHint } from "./log.ts";

export interface JobContext {
  /** 刷新进度文案（会同时更新 Notice 与状态栏） */
  progress(text: string): void;
  /** 取消信号，传给长任务 */
  signal: AbortSignal;
}

export interface Job {
  /** 去重键，一般用文件路径 */
  key: string;
  /** 进度里显示的名字 */
  title: string;
  run(ctx: JobContext): Promise<void>;
}

/** 队列快照里的一项（管理界面底部任务栏用）。 */
export interface JobSnapshotItem {
  key: string;
  title: string;
  /** 当前步骤文案；排队中的项为空串 */
  step: string;
  /** 开始时间戳，排队中的项为 null */
  startedAt: number | null;
}

export interface JobsSnapshot {
  /** 正在跑的项，按开始顺序；没有就是空数组 */
  running: JobSnapshotItem[];
  /** 还在排队的项，按将要执行的顺序 */
  queued: JobSnapshotItem[];
}

interface Active {
  job: Job;
  controller: AbortController;
  startedAt: number;
  step: string;
}

interface Stats {
  done: number;
  ok: number;
  cancelled: number;
  failed: string[];
}

export class JobQueue {
  private queue: Job[] = [];
  private active = new Map<string, Active>();
  private busy = false;
  private cancelAll = false;
  private stats: Stats = { done: 0, ok: 0, cancelled: 0, failed: [] };
  private statusEl: HTMLElement | null = null;
  private notice: Notice | null = null;
  /** 队列变化的订阅者（管理界面的底部任务栏）；退订靠 onChange 返回的函数 */
  private listeners = new Set<() => void>();

  private plugin: Plugin;
  private concurrency: () => number;

  /**
   * @param concurrency 同时最多跑几项；每次开新任务前都会重新读一次，改设置立即生效
   */
  constructor(plugin: Plugin, concurrency: () => number = () => 1) {
    this.plugin = plugin;
    this.concurrency = concurrency;
  }

  get size(): number {
    return this.queue.length + this.active.size;
  }

  /** 正在跑的第一项的名字（状态栏文案用） */
  get currentTitle(): string | null {
    const first = this.active.values().next();
    return first.done ? null : first.value.job.title;
  }

  has(key: string): boolean {
    return this.active.has(key) || this.queue.some((j) => j.key === key);
  }

  /**
   * 订阅队列变化（入队、开跑、进度、结束、取消都会触发）。
   * 返回退订函数，视图 onClose 时调一下即可，不需要别的清理。
   */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** 当前队列的只读快照，给底部任务栏渲染用。 */
  snapshot(): JobsSnapshot {
    return {
      running: [...this.active.values()].map((a) => ({
        key: a.job.key,
        title: a.job.title,
        step: a.step,
        startedAt: a.startedAt,
      })),
      queued: this.queue.map((job) => ({ key: job.key, title: job.title, step: "", startedAt: null })),
    };
  }

  /** 按 key 取消一项：正在跑的走 abort，还在排队的直接从队列里摘掉。 */
  cancelJob(key: string): boolean {
    const running = this.active.get(key);
    if (running) {
      running.controller.abort();
      return true;
    }
    const before = this.queue.length;
    this.queue = this.queue.filter((j) => j.key !== key);
    if (this.queue.length === before) return false;
    this.refresh();
    this.emit();
    return true;
  }

  private emit(): void {
    for (const listener of [...this.listeners]) {
      try {
        listener();
      } catch (e) {
        // 订阅者自己的问题不能拖垮队列
        console.warn("[paper-desk] 队列订阅者抛错", e);
      }
    }
  }

  /** 入队（自动去重）。返回真正入队的条数。 */
  enqueue(jobs: Job[]): number {
    const fresh = jobs.filter((j) => !this.has(j.key));
    if (fresh.length === 0) {
      new Notice("这些任务已经在队列里了。");
      return 0;
    }
    this.queue.push(...fresh);
    if (this.busy) {
      new Notice(
        fresh.length === 1
          ? `已加入队列：「${fresh[0].title}」（第 ${this.size} 位）`
          : `已加入队列：${fresh.length} 项（共 ${this.size} 项）`
      );
    } else {
      this.busy = true;
      this.cancelAll = false;
      this.stats = { done: 0, ok: 0, cancelled: 0, failed: [] };
    }
    this.emit();
    this.pump();
    return fresh.length;
  }

  /** 取消正在跑的全部项（状态栏与常驻通知的点击动作），队列里排着的继续 */
  cancelCurrent(): void {
    for (const a of this.active.values()) a.controller.abort();
  }

  /** 取消正在跑的并清空队列 */
  cancelAllJobs(): void {
    this.cancelAll = true;
    this.queue = [];
    this.cancelCurrent();
    this.emit();
  }

  /** 插件 onunload 调用 */
  dispose(): void {
    this.cancelAllJobs();
    this.clearStatus();
    this.listeners.clear();
  }

  /** 只要还有空位就从队列头部开新任务；每项跑完再回来补位。 */
  private pump(): void {
    if (!this.busy) return;
    const limit = Math.max(1, Math.floor(this.concurrency()));
    while (this.active.size < limit && this.queue.length > 0 && !this.cancelAll) {
      const job = this.queue.shift();
      if (!job) break;
      void this.start(job);
    }
    if (this.active.size === 0 && (this.queue.length === 0 || this.cancelAll)) this.finish();
    else this.refresh();
  }

  private async start(job: Job): Promise<void> {
    const controller = new AbortController();
    const startedAt = Date.now();
    const entry: Active = { job, controller, startedAt, step: "准备中…" };
    this.active.set(job.key, entry);
    this.refresh();
    this.emit();
    logInfo("jobs", "任务开始", { key: job.key, title: job.title, queued: this.queue.length, running: this.active.size });
    try {
      await job.run({
        progress: (text: string) => {
          logInfo("jobs", "进度", { key: job.key, step: text });
          if (entry.step !== text) {
            entry.step = text;
            this.refresh();
            this.emit();
          }
        },
        signal: controller.signal,
      });
      this.stats.ok++;
      logInfo("jobs", "任务完成", { key: job.key, ms: Date.now() - startedAt });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (controller.signal.aborted) {
        this.stats.cancelled++;
        logWarn("jobs", "任务已取消", { key: job.key, ms: Date.now() - startedAt });
      } else {
        console.error("[paper-desk]", job.key, err);
        this.stats.failed.push(job.title);
        // 日志里带完整 error.stack，Notice 里只放一句话 + 「详情见日志」
        logError("jobs", "任务失败", err, {
          key: job.key,
          title: job.title,
          step: entry.step,
          ms: Date.now() - startedAt,
        });
        new Notice(withLogHint(`失败：${job.title}——${message}`), 12000);
      }
    } finally {
      this.active.delete(job.key);
      this.stats.done++;
      this.emit();
      this.pump();
    }
  }

  /** 队列跑空：汇总、清状态栏与常驻通知 */
  private finish(): void {
    const s = this.stats;
    const cancelled = this.cancelAll;
    this.busy = false;
    this.cancelAll = false;
    this.queue = [];
    this.clearStatus();
    this.emit();
    if (s.done > 1 || cancelled || s.failed.length > 0 || s.cancelled > 0) {
      const parts = [`成功 ${s.ok}`];
      if (s.cancelled > 0) parts.push(`取消 ${s.cancelled}`);
      if (s.failed.length > 0) {
        const head = s.failed.slice(0, 3).join("、");
        parts.push(`失败 ${s.failed.length}（${head}${s.failed.length > 3 ? " 等" : ""}）`);
      }
      new Notice(`${cancelled ? "队列已取消" : "✅ 队列完成"}：${parts.join("，")}`, 15000);
    }
  }

  /** 组装状态栏 / 常驻通知的一行文案 */
  private refresh(): void {
    if (this.active.size === 0) return;
    const total = this.stats.done + this.active.size + this.queue.length;
    const entries = [...this.active.values()];
    const first = entries[0];
    const text =
      entries.length === 1
        ? `[${this.stats.done + 1}/${total}] ${first.job.title} · ${first.step}`
        : `进行中 ${entries.length} 项（共 ${total}）· ${first.job.title} · ${first.step}`;
    this.setStatus(text);
  }

  private setStatus(full: string): void {
    if (!this.statusEl) {
      this.statusEl = this.plugin.addStatusBarItem();
      this.statusEl.addClass("pd-status");
      this.statusEl.setAttribute("aria-label", "点击取消正在跑的任务");
      this.statusEl.onClickEvent(() => this.cancelCurrent());
    }
    this.statusEl.setText("📄 " + full);
    // 部分主题会把状态栏收起来，所以进度必须另有一路常驻通知
    if (!this.notice) {
      this.notice = new Notice("", 0);
      this.notice.noticeEl.addClass("pd-progress-notice");
      this.notice.noticeEl.onClickEvent(() => this.cancelCurrent());
    }
    this.notice.setMessage("📄 " + full + "（点击取消）");
  }

  private clearStatus(): void {
    this.statusEl?.remove();
    this.statusEl = null;
    this.notice?.hide();
    this.notice = null;
  }
}
