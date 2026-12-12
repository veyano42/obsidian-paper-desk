/* Paper Desk —— 由 src/ 构建而成，请勿直接编辑本文件。
   改代码去 src/，改样式去 src/styles/，然后 `npm run build`。
   刻意不压缩：读这个文件是排查线上问题最直接的手段。 */
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => main_default
});
module.exports = __toCommonJS(main_exports);

// src/plugin.ts
var import_obsidian16 = require("obsidian");

// src/settings.ts
var import_obsidian = require("obsidian");
var DEFAULT_SETTINGS = {
  notesFolder: "Papers/Notes",
  templatePath: "Papers/template.md",
  materialsFolder: "Papers/Materials",
  promptNotePath: "Papers/processing-prompt.md",
  trashFolder: "Papers/Trash",
  lastTasks: ["import", "translate", "explain"],
  imageScale: 4,
  groups: [],
  series: {}
};
var PaperDeskSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("pd-settings");
    this.section("\u5E93\u5185\u4F4D\u7F6E");
    this.text(
      "\u8BBA\u6587\u7B14\u8BB0\u6587\u4EF6\u5939",
      "\u8BBA\u6587\u7B14\u8BB0\u5199\u8FDB\u8FD9\u4E2A\u6587\u4EF6\u5939\uFF08\u65E7/ \u4E4B\u7C7B\u7684\u5B50\u6587\u4EF6\u5939\u4E0D\u5F52\u63D2\u4EF6\u7BA1\uFF09\u3002",
      () => this.plugin.settings.notesFolder,
      (v) => this.plugin.settings.notesFolder = v.trim() || DEFAULT_SETTINGS.notesFolder
    );
    this.text(
      "\u8BBA\u6587\u7B14\u8BB0\u6A21\u677F",
      "\u65B0\u5EFA\u7B14\u8BB0\u65F6\u5957\u7528\u7684\u6A21\u677F\u6587\u4EF6\uFF1B\u5C5E\u6027\u987A\u5E8F\u4EE5\u6A21\u677F\u4E3A\u51C6\u3002",
      () => this.plugin.settings.templatePath,
      (v) => this.plugin.settings.templatePath = v.trim() || DEFAULT_SETTINGS.templatePath
    );
    this.text(
      "\u8D44\u6599\u6587\u4EF6\u5939",
      "\u6BCF\u7BC7\u8BBA\u6587\u4E00\u4E2A\u5B50\u6587\u4EF6\u5939\uFF1A<\u6807\u9898>.pdf\u3001\u6B63\u6587.txt\u3001\u56FE\u8868.json\u3001fig-N.png\u3002\u5BFC\u5165\u65F6\u81EA\u52A8\u5EFA\u597D\u5E76\u62BD\u53D6\u3002",
      () => this.plugin.settings.materialsFolder,
      (v) => this.plugin.settings.materialsFolder = v.trim() || DEFAULT_SETTINGS.materialsFolder
    );
    this.text(
      "\u63D0\u793A\u8BCD\u7B14\u8BB0",
      "\u300C\u751F\u6210\u5904\u7406\u6307\u4EE4\u300D\u6309\u8FD9\u7BC7\u7B14\u8BB0\u7684\u4E8C\u7EA7\u5C0F\u8282\u53D6\u6BB5\uFF08\u5BFC\u5165 / \u7FFB\u8BD1 / \u8BB2\u89E3 / \u6982\u62EC / \u95EE\u7B54 / \u53D1\u8868\u4FE1\u606F / \u603B\u5219 / \u6279\u5904\u7406\u89C4\u5219 / \u9A8C\u6536\u6E05\u5355\uFF09\u3002",
      () => this.plugin.settings.promptNotePath,
      (v) => this.plugin.settings.promptNotePath = v.trim() || DEFAULT_SETTINGS.promptNotePath
    );
    this.text(
      "\u56DE\u6536\u76EE\u5F55",
      "\u5220\u9664\u8BBA\u6587\u65F6\uFF0C\u7B14\u8BB0\u548C\u5B83\u7684\u8D44\u6599\u6587\u4EF6\u5939\u4E00\u8D77\u79FB\u5230\u8FD9\u91CC\uFF0C\u4E0D\u76F4\u63A5\u5220\u9664\uFF1B\u6E05\u7A7A\u7531\u4F60\u81EA\u5DF1\u505A\u3002",
      () => this.plugin.settings.trashFolder,
      (v) => this.plugin.settings.trashFolder = v.trim() || DEFAULT_SETTINGS.trashFolder
    );
    this.section("\u7D20\u6750");
    this.number(
      "\u622A\u56FE\u500D\u7387",
      "\u5BFC\u5165\u65F6\u4ECE PDF \u91CC\u622A\u56FE\u8868\u7684\u6E32\u67D3\u500D\u7387\uFF0C4 \u8868\u793A PDF \u7684 1pt \u6E32\u67D3\u6210 4px\uFF08\u6574\u9875\u7EA6 2400px \u5BBD\uFF09\u3002\u4F4E\u4E8E 3 \u5728\u9AD8\u5206\u5C4F\u4E0A\u4F1A\u53D1\u865A\uFF1B\u8C03\u5927\u66F4\u6E05\u6670\uFF0C\u4E5F\u66F4\u5360\u7A7A\u95F4\u3002\u6539\u540E\u5BF9\u4E4B\u540E\u5BFC\u5165\u7684\u8BBA\u6587\u751F\u6548\uFF0C\u65E7\u7684\u7528\u300C\u91CD\u65B0\u62BD\u53D6\u8D44\u6599\u300D\u3002",
      1,
      6,
      () => this.plugin.settings.imageScale,
      (v) => this.plugin.settings.imageScale = v,
      0.5
    );
  }
  section(title) {
    this.containerEl.createEl("h3", { text: title, cls: "pd-settings-section" });
  }
  text(name, desc, get, set) {
    new import_obsidian.Setting(this.containerEl).setName(name).setDesc(desc).addText(
      (text) => text.setValue(get()).onChange(async (value) => {
        set(value);
        await this.plugin.saveSettings();
      })
    );
  }
  number(name, desc, min, max, get, set, step = 1) {
    new import_obsidian.Setting(this.containerEl).setName(name).setDesc(desc).addSlider(
      (slider) => slider.setLimits(min, max, step).setValue(get()).setDynamicTooltip().onChange(async (value) => {
        set(value);
        await this.plugin.saveSettings();
      })
    );
  }
};

// src/services/jobs.ts
var import_obsidian2 = require("obsidian");

// src/core/log-format.ts
var LOG_MAX_BYTES = 2 * 1024 * 1024;
var LOG_HINT = "\u8BE6\u60C5\u89C1\u65E5\u5FD7";
function withLogHint(message) {
  const text = (message ?? "").trim();
  if (text === "") return LOG_HINT + "\u3002";
  if (text.includes(LOG_HINT)) return text;
  return /[。.!！?？]$/.test(text) ? `${text}${LOG_HINT}\u3002` : `${text}\u3002${LOG_HINT}\u3002`;
}
function isoTime(time) {
  if (typeof time === "string") return time;
  return time.toISOString();
}
function oneLine(value) {
  return value.replace(/\r/g, "").replace(/\n/g, "\\n").replace(/\t/g, "\\t");
}
function formatLogLine(record) {
  const head = `${isoTime(record.time)}  ${record.level.toUpperCase().padEnd(5)}  ${record.scope}`;
  const body = oneLine(record.message ?? "");
  const fields = record.fields;
  if (!fields || Object.keys(fields).length === 0) return `${head}  ${body}`;
  let tail;
  try {
    tail = JSON.stringify(fields, jsonSafe);
  } catch {
    tail = '{"_":"\u5B57\u6BB5\u65E0\u6CD5\u5E8F\u5217\u5316"}';
  }
  return `${head}  ${body}  ${oneLine(tail)}`;
}
function jsonSafe(_key, value) {
  if (value instanceof Error) return formatError(value);
  if (typeof value === "bigint") return String(value);
  if (typeof value === "function") return "[function]";
  return value;
}
function shouldRotate(size, max = LOG_MAX_BYTES) {
  return Number.isFinite(size) && size >= max;
}
function formatError(err, maxStack = 2e3) {
  if (err instanceof Error) {
    const head = `${err.name}: ${err.message}`;
    const stack = (err.stack ?? "").trim();
    if (stack === "") return head;
    const clipped = stack.length <= maxStack ? stack : "\u2026" + stack.slice(-maxStack);
    return clipped.startsWith(head) ? clipped : `${head}
${clipped}`;
  }
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}
function describePdfExtract(s) {
  return {
    pages: s.requestedPages && s.requestedPages.length > 0 ? s.requestedPages.join(",") : "\u5168\u90E8",
    pageCount: s.pageCount,
    extracted: s.extractedPages,
    lines: s.lines,
    pieces: s.pieces,
    chars: s.chars,
    ms: s.durationMs
  };
}

// src/services/desktop.ts
var cached;
function findRequire() {
  if (typeof require === "function") return require;
  const w = typeof window !== "undefined" ? window : void 0;
  if (w && typeof w.require === "function") return w.require;
  if (typeof process === "undefined") return null;
  const p = process;
  if (typeof p.getBuiltinModule === "function") return (id) => p.getBuiltinModule(id);
  return null;
}
function desktopModules() {
  if (cached !== void 0) return cached;
  try {
    const req = findRequire();
    if (!req) throw new Error("no require");
    const mods = {
      fs: req("fs"),
      path: req("path"),
      os: req("os"),
      childProcess: req("child_process")
    };
    if (!mods.fs || !mods.path || typeof mods.fs.appendFileSync !== "function") {
      throw new Error("node builtins unavailable");
    }
    cached = mods;
  } catch (e) {
    console.warn("[paper-desk] \u684C\u9762\u6A21\u5757\u4E0D\u53EF\u7528", e);
    cached = null;
  }
  return cached;
}
function requireDesktop() {
  const m = desktopModules();
  if (!m) throw new Error("Paper Desk \u53EA\u80FD\u5728\u684C\u9762\u7AEF\u8FD0\u884C\uFF08\u9700\u8981 Node \u5B50\u8FDB\u7A0B\u4E0E\u6587\u4EF6\u7CFB\u7EDF\uFF09\u3002");
  return m;
}
function requireObsidian() {
  const req = findRequire();
  if (!req) throw new Error("\u62FF\u4E0D\u5230 Obsidian API \u6A21\u5757\uFF08\u5F53\u524D\u4E0D\u662F Obsidian \u6E32\u67D3\u8FDB\u7A0B\uFF09\u3002");
  const mod = req("obsidian");
  if (!mod || typeof mod !== "object") {
    throw new Error('\u62FF\u4E0D\u5230 Obsidian API \u6A21\u5757\uFF08require("obsidian") \u8FD4\u56DE\u7A7A\uFF09\u3002');
  }
  return mod;
}
function vaultBasePath(app) {
  const adapter = app.vault.adapter;
  if (typeof adapter.getBasePath === "function") return adapter.getBasePath();
  return adapter.basePath ?? "";
}
function dialogCandidates(req) {
  const found = [];
  const push = (via, dialog, parent) => {
    const d = dialog;
    if (d && typeof d.showOpenDialog === "function") found.push({ via, dialog: d, parent });
  };
  try {
    const remote = req("@electron/remote");
    let parent = null;
    try {
      parent = typeof remote?.getCurrentWindow === "function" ? remote.getCurrentWindow() : null;
    } catch {
    }
    push("@electron/remote", remote?.dialog, parent);
  } catch {
  }
  try {
    const electron = req("electron");
    let parent = null;
    try {
      parent = typeof electron?.remote?.getCurrentWindow === "function" ? electron.remote.getCurrentWindow() : null;
    } catch {
    }
    push("electron.remote", electron?.remote?.dialog, parent);
    push("electron.dialog", electron?.dialog, null);
  } catch {
  }
  return found;
}
function electronDialog() {
  try {
    const req = findRequire();
    if (!req) return null;
    const candidate = dialogCandidates(req)[0];
    if (!candidate) return null;
    const { via, dialog, parent } = candidate;
    return {
      via,
      async showOpenDialog(options) {
        const raw = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options);
        return normalizeOpenDialogResult(raw);
      }
    };
  } catch (e) {
    console.warn("[paper-desk] \u62FF\u4E0D\u5230 Electron dialog", e);
    return null;
  }
}
function normalizeOpenDialogResult(raw) {
  if (Array.isArray(raw)) return { canceled: raw.length === 0, filePaths: raw.map(String) };
  const o = raw ?? {};
  const filePaths = Array.isArray(o.filePaths) ? o.filePaths.map(String) : [];
  return { canceled: o.canceled === true || filePaths.length === 0, filePaths };
}
function revealInFinder(fullPath) {
  try {
    const req = findRequire();
    if (!req) return false;
    const fromElectron = req("electron")?.shell;
    const shell = fromElectron && typeof fromElectron.showItemInFolder === "function" ? fromElectron : req("@electron/remote")?.shell;
    if (!shell || typeof shell.showItemInFolder !== "function") return false;
    shell.showItemInFolder(fullPath);
    return true;
  } catch (e) {
    console.warn("[paper-desk] \u5728 Finder \u4E2D\u663E\u793A\u5931\u8D25", e);
    return false;
  }
}
function homeDir() {
  const m = desktopModules();
  if (m) return m.os.homedir();
  return typeof process !== "undefined" ? process.env.HOME ?? "" : "";
}

// src/services/log.ts
var enabled = false;
var warned = false;
function logFilePath() {
  const m = desktopModules();
  if (!m) return "";
  return m.path.join(homeDir(), ".cache", "paper-desk", "paper-desk.log");
}
function initLog(version, extra) {
  enabled = true;
  warned = false;
  write("info", "session", `Paper Desk v${version} \u5DF2\u52A0\u8F7D`, {
    log: logFilePath(),
    ...extra ?? {}
  });
}
function shutdownLog() {
  if (enabled) write("info", "session", "Paper Desk \u5DF2\u5378\u8F7D");
  enabled = false;
}
function rotateIfNeeded(fs, file) {
  try {
    const st = fs.statSync(file);
    if (!shouldRotate(st.size, LOG_MAX_BYTES)) return;
    fs.rmSync(file + ".1", { force: true });
    fs.renameSync(file, file + ".1");
  } catch {
  }
}
function write(level, scope, message, fields) {
  if (!enabled) return;
  const m = desktopModules();
  if (!m) return;
  const file = logFilePath();
  if (file === "") return;
  try {
    m.fs.mkdirSync(m.path.dirname(file), { recursive: true });
    rotateIfNeeded(m.fs, file);
    m.fs.appendFileSync(file, formatLogLine({ time: /* @__PURE__ */ new Date(), level, scope, message, fields }) + "\n", "utf8");
  } catch (e) {
    if (!warned) {
      warned = true;
      console.warn("[paper-desk] \u65E5\u5FD7\u5199\u5165\u5931\u8D25\uFF0C\u540E\u7EED\u4E0D\u518D\u63D0\u793A", e);
    }
  }
}
function logInfo(scope, message, fields) {
  write("info", scope, message, fields);
}
function logWarn(scope, message, fields) {
  write("warn", scope, message, fields);
}
function logError(scope, message, err, fields) {
  write("error", scope, message, { ...fields ?? {}, error: formatError(err) });
}
function logPdfExtract(stats) {
  write("info", "pdf", "\u62BD\u53D6\u5B8C\u6210", describePdfExtract(stats));
}

// src/services/jobs.ts
var JobQueue = class {
  /**
   * @param concurrency 同时最多跑几项；每次开新任务前都会重新读一次，改设置立即生效
   */
  constructor(plugin, concurrency = () => 1) {
    this.queue = [];
    this.active = /* @__PURE__ */ new Map();
    this.busy = false;
    this.cancelAll = false;
    this.stats = { done: 0, ok: 0, cancelled: 0, failed: [] };
    this.statusEl = null;
    this.notice = null;
    /** 队列变化的订阅者（管理界面的底部任务栏）；退订靠 onChange 返回的函数 */
    this.listeners = /* @__PURE__ */ new Set();
    this.plugin = plugin;
    this.concurrency = concurrency;
  }
  get size() {
    return this.queue.length + this.active.size;
  }
  /** 正在跑的第一项的名字（状态栏文案用） */
  get currentTitle() {
    const first = this.active.values().next();
    return first.done ? null : first.value.job.title;
  }
  has(key) {
    return this.active.has(key) || this.queue.some((j) => j.key === key);
  }
  /**
   * 订阅队列变化（入队、开跑、进度、结束、取消都会触发）。
   * 返回退订函数，视图 onClose 时调一下即可，不需要别的清理。
   */
  onChange(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  /** 当前队列的只读快照，给底部任务栏渲染用。 */
  snapshot() {
    return {
      running: [...this.active.values()].map((a) => ({
        key: a.job.key,
        title: a.job.title,
        step: a.step,
        startedAt: a.startedAt
      })),
      queued: this.queue.map((job) => ({ key: job.key, title: job.title, step: "", startedAt: null }))
    };
  }
  /** 按 key 取消一项：正在跑的走 abort，还在排队的直接从队列里摘掉。 */
  cancelJob(key) {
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
  emit() {
    for (const listener of [...this.listeners]) {
      try {
        listener();
      } catch (e) {
        console.warn("[paper-desk] \u961F\u5217\u8BA2\u9605\u8005\u629B\u9519", e);
      }
    }
  }
  /** 入队（自动去重）。返回真正入队的条数。 */
  enqueue(jobs) {
    const fresh = jobs.filter((j) => !this.has(j.key));
    if (fresh.length === 0) {
      new import_obsidian2.Notice("\u8FD9\u4E9B\u4EFB\u52A1\u5DF2\u7ECF\u5728\u961F\u5217\u91CC\u4E86\u3002");
      return 0;
    }
    this.queue.push(...fresh);
    if (this.busy) {
      new import_obsidian2.Notice(
        fresh.length === 1 ? `\u5DF2\u52A0\u5165\u961F\u5217\uFF1A\u300C${fresh[0].title}\u300D\uFF08\u7B2C ${this.size} \u4F4D\uFF09` : `\u5DF2\u52A0\u5165\u961F\u5217\uFF1A${fresh.length} \u9879\uFF08\u5171 ${this.size} \u9879\uFF09`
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
  cancelCurrent() {
    for (const a of this.active.values()) a.controller.abort();
  }
  /** 取消正在跑的并清空队列 */
  cancelAllJobs() {
    this.cancelAll = true;
    this.queue = [];
    this.cancelCurrent();
    this.emit();
  }
  /** 插件 onunload 调用 */
  dispose() {
    this.cancelAllJobs();
    this.clearStatus();
    this.listeners.clear();
  }
  /** 只要还有空位就从队列头部开新任务；每项跑完再回来补位。 */
  pump() {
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
  async start(job) {
    const controller = new AbortController();
    const startedAt = Date.now();
    const entry = { job, controller, startedAt, step: "\u51C6\u5907\u4E2D\u2026" };
    this.active.set(job.key, entry);
    this.refresh();
    this.emit();
    logInfo("jobs", "\u4EFB\u52A1\u5F00\u59CB", { key: job.key, title: job.title, queued: this.queue.length, running: this.active.size });
    try {
      await job.run({
        progress: (text) => {
          logInfo("jobs", "\u8FDB\u5EA6", { key: job.key, step: text });
          if (entry.step !== text) {
            entry.step = text;
            this.refresh();
            this.emit();
          }
        },
        signal: controller.signal
      });
      this.stats.ok++;
      logInfo("jobs", "\u4EFB\u52A1\u5B8C\u6210", { key: job.key, ms: Date.now() - startedAt });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (controller.signal.aborted) {
        this.stats.cancelled++;
        logWarn("jobs", "\u4EFB\u52A1\u5DF2\u53D6\u6D88", { key: job.key, ms: Date.now() - startedAt });
      } else {
        console.error("[paper-desk]", job.key, err);
        this.stats.failed.push(job.title);
        logError("jobs", "\u4EFB\u52A1\u5931\u8D25", err, {
          key: job.key,
          title: job.title,
          step: entry.step,
          ms: Date.now() - startedAt
        });
        new import_obsidian2.Notice(withLogHint(`\u5931\u8D25\uFF1A${job.title}\u2014\u2014${message}`), 12e3);
      }
    } finally {
      this.active.delete(job.key);
      this.stats.done++;
      this.emit();
      this.pump();
    }
  }
  /** 队列跑空：汇总、清状态栏与常驻通知 */
  finish() {
    const s = this.stats;
    const cancelled = this.cancelAll;
    this.busy = false;
    this.cancelAll = false;
    this.queue = [];
    this.clearStatus();
    this.emit();
    if (s.done > 1 || cancelled || s.failed.length > 0 || s.cancelled > 0) {
      const parts = [`\u6210\u529F ${s.ok}`];
      if (s.cancelled > 0) parts.push(`\u53D6\u6D88 ${s.cancelled}`);
      if (s.failed.length > 0) {
        const head = s.failed.slice(0, 3).join("\u3001");
        parts.push(`\u5931\u8D25 ${s.failed.length}\uFF08${head}${s.failed.length > 3 ? " \u7B49" : ""}\uFF09`);
      }
      new import_obsidian2.Notice(`${cancelled ? "\u961F\u5217\u5DF2\u53D6\u6D88" : "\u2705 \u961F\u5217\u5B8C\u6210"}\uFF1A${parts.join("\uFF0C")}`, 15e3);
    }
  }
  /** 组装状态栏 / 常驻通知的一行文案 */
  refresh() {
    if (this.active.size === 0) return;
    const total = this.stats.done + this.active.size + this.queue.length;
    const entries = [...this.active.values()];
    const first = entries[0];
    const text = entries.length === 1 ? `[${this.stats.done + 1}/${total}] ${first.job.title} \xB7 ${first.step}` : `\u8FDB\u884C\u4E2D ${entries.length} \u9879\uFF08\u5171 ${total}\uFF09\xB7 ${first.job.title} \xB7 ${first.step}`;
    this.setStatus(text);
  }
  setStatus(full) {
    if (!this.statusEl) {
      this.statusEl = this.plugin.addStatusBarItem();
      this.statusEl.addClass("pd-status");
      this.statusEl.setAttribute("aria-label", "\u70B9\u51FB\u53D6\u6D88\u6B63\u5728\u8DD1\u7684\u4EFB\u52A1");
      this.statusEl.onClickEvent(() => this.cancelCurrent());
    }
    this.statusEl.setText("\u{1F4C4} " + full);
    if (!this.notice) {
      this.notice = new import_obsidian2.Notice("", 0);
      this.notice.noticeEl.addClass("pd-progress-notice");
      this.notice.noticeEl.onClickEvent(() => this.cancelCurrent());
    }
    this.notice.setMessage("\u{1F4C4} " + full + "\uFF08\u70B9\u51FB\u53D6\u6D88\uFF09");
  }
  clearStatus() {
    this.statusEl?.remove();
    this.statusEl = null;
    this.notice?.hide();
    this.notice = null;
  }
};

// src/services/notes.ts
var import_obsidian3 = require("obsidian");

// src/core/frontmatter.ts
var ILLEGAL = /[/\\*?"<>|]/g;
function safeTitle(raw, maxLength = 120) {
  let s = (raw ?? "").replace(/\r?\n/g, " ");
  s = s.replace(/\s*:\s*/g, " - ");
  s = s.replace(ILLEGAL, "");
  s = s.replace(/\s+/g, " ").trim();
  s = s.replace(/^\.+/, "").replace(/\.+$/, "").trim();
  if (s.length > maxLength) s = s.slice(0, maxLength).trim();
  return s;
}
function linkTargetFromPath(vaultPath) {
  const base = vaultPath.split("/").pop() ?? vaultPath;
  return base.replace(/\.md$/i, "");
}

// src/services/notes.ts
var NotesService = class {
  constructor(app, options) {
    this.app = app;
    this.options = options;
  }
  /** 确保文件夹存在（逐级创建）。 */
  async ensureFolder(path) {
    const clean = (0, import_obsidian3.normalizePath)(path);
    if (clean === "" || clean === "/") return;
    const parts = clean.split("/");
    let acc = "";
    for (const part of parts) {
      acc = acc === "" ? part : `${acc}/${part}`;
      if (!this.app.vault.getAbstractFileByPath(acc)) {
        try {
          await this.app.vault.createFolder(acc);
        } catch {
        }
      }
    }
  }
  /**
   * 只填空字段：已有的非空值一律不动，用户自己加的字段（zotero_key 等）也保留。
   * 返回真正写进去的字段名。
   */
  async fillEmptyFrontmatter(file, data) {
    const written = [];
    await this.app.fileManager.processFrontMatter(file, (fm) => {
      for (const [key, value] of Object.entries(data)) {
        if (value === void 0 || value === null || value === "") continue;
        if (Array.isArray(value) && value.length === 0) continue;
        const existing = fm[key];
        const empty = existing === void 0 || existing === null || existing === "" || Array.isArray(existing) && existing.length === 0;
        if (!empty) continue;
        fm[key] = value;
        written.push(key);
      }
    });
    return written;
  }
  /** 强制覆盖指定字段（F2 用户勾了「覆盖」时才走这条）；值为 null 表示把字段删掉。 */
  async setFrontmatter(file, data) {
    await this.app.fileManager.processFrontMatter(file, (fm) => {
      for (const [key, value] of Object.entries(data)) {
        if (value === void 0) continue;
        if (value === null) delete fm[key];
        else fm[key] = value;
      }
    });
  }
  getFrontmatter(file) {
    return this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
  }
  /**
   * 「当前论文」解析（规格书 §1.1）：
   * - 活动文件是 .md 且 frontmatter 有 pdf → 用它
   * - 活动文件是 .pdf → 按文件名反查同名笔记（资料文件夹里的 PDF 与笔记同名）
   * 找不到返回 null，由调用方给 Notice，不抛异常。
   */
  findPaperForActiveFile() {
    const active = this.app.workspace.getActiveFile();
    if (!active) return null;
    if (active.extension === "md") return this.paperFromNote(active);
    if (active.extension === "pdf") {
      const { notesFolder } = this.options();
      const notePath = (0, import_obsidian3.normalizePath)(`${notesFolder}/${active.basename}.md`);
      const note = this.app.vault.getAbstractFileByPath(notePath);
      if (note instanceof import_obsidian3.TFile) return this.paperFromNote(note);
      return null;
    }
    return null;
  }
  paperFromNote(note) {
    const fm = this.getFrontmatter(note);
    const pdfPath = typeof fm.pdf === "string" && fm.pdf !== "" ? (0, import_obsidian3.normalizePath)(fm.pdf) : null;
    const pdf = pdfPath ? this.app.vault.getAbstractFileByPath(pdfPath) : null;
    const title = typeof fm.title === "string" && fm.title !== "" ? fm.title : note.basename;
    return {
      note,
      pdfPath,
      pdf: pdf instanceof import_obsidian3.TFile ? pdf : null,
      title
    };
  }
  /** 论文笔记文件夹里所有 .md（排除「… 中文翻译」产物）。 */
  listPaperNotes() {
    const { notesFolder } = this.options();
    const prefix = (0, import_obsidian3.normalizePath)(notesFolder) + "/";
    return this.app.vault.getMarkdownFiles().filter((f) => f.path.startsWith(prefix)).filter((f) => !f.basename.endsWith(" \u4E2D\u6587\u7FFB\u8BD1"));
  }
  /** 模板正文（去掉 frontmatter 与「建好笔记后删掉」的提示块）。 */
  async templateBody() {
    const { templatePath } = this.options();
    const file = this.app.vault.getAbstractFileByPath((0, import_obsidian3.normalizePath)(templatePath));
    if (!(file instanceof import_obsidian3.TFile)) return "## \u6458\u8981\n";
    const raw = await this.app.vault.cachedRead(file);
    const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/, "");
    return body.replace(/^>[ \t]?\[!\w+\][^\n]*(?:\n>[^\n]*)*\n?/gm, "").replace(/^\n+/, "");
  }
  /**
   * 按模板建论文笔记。同名已存在时不覆盖，返回既有文件。
   * frontmatter 交给 processFrontMatter 写，正文用模板 + 传入的 body。
   */
  async createNoteFromTemplate(title, frontmatter, body) {
    const { notesFolder } = this.options();
    await this.ensureFolder(notesFolder);
    const name = safeTitle(title);
    const path = (0, import_obsidian3.normalizePath)(`${notesFolder}/${name}.md`);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof import_obsidian3.TFile) {
      await this.fillEmptyFrontmatter(existing, frontmatter);
      return { file: existing, created: false };
    }
    const template = body ?? await this.templateBody();
    const file = await this.app.vault.create(path, template.trimStart());
    await this.fillEmptyFrontmatter(file, frontmatter);
    return { file, created: true };
  }
  /** 读整份 PDF 字节。 */
  async readPdfBytes(file) {
    return this.app.vault.readBinary(file);
  }
  /** `[[…]]` 用的链接目标 */
  linkTarget(file) {
    return linkTargetFromPath(file.path);
  }
};

// src/features/index.ts
var import_obsidian15 = require("obsidian");

// src/features/import.ts
var import_obsidian5 = require("obsidian");

// src/core/pdf-layout.ts
function makeBox(x0, y0, x1, y1) {
  return { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) };
}
function boxWidth(b) {
  return b.x1 - b.x0;
}
function boxHeight(b) {
  return b.y1 - b.y0;
}
function boxArea(b) {
  return Math.max(0, boxWidth(b)) * Math.max(0, boxHeight(b));
}
function unionBox(a, b) {
  return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
}
function expandBox(b, dx, dy) {
  return { x0: b.x0 - dx, y0: b.y0 - dy, x1: b.x1 + dx, y1: b.y1 + dy };
}
function clampBox(b, page) {
  return {
    x0: Math.max(b.x0, page.x0),
    y0: Math.max(b.y0, page.y0),
    x1: Math.min(b.x1, page.x1),
    y1: Math.min(b.y1, page.y1)
  };
}
function boxesIntersect(a, b) {
  return a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
}
function overlapRatio(a, b) {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (w <= 0 || h <= 0) return 0;
  const small = Math.min(boxArea(a), boxArea(b));
  return small <= 0 ? 0 : w * h / small;
}
function containedRatio(inner, outer) {
  const w = Math.min(inner.x1, outer.x1) - Math.max(inner.x0, outer.x0);
  const h = Math.min(inner.y1, outer.y1) - Math.max(inner.y0, outer.y0);
  if (w <= 0 || h <= 0) return 0;
  const a = boxArea(inner);
  return a <= 0 ? 0 : w * h / a;
}
function yContainedRatio(inner, y0, y1) {
  const h = Math.min(inner.y1, y1) - Math.max(inner.y0, y0);
  const own = boxHeight(inner);
  if (h <= 0) return 0;
  return own <= 0 ? 1 : Math.min(1, h / own);
}
function xOverlapRatio(a, b) {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  if (w <= 0) return 0;
  const small = Math.min(boxWidth(a), boxWidth(b));
  return small <= 0 ? 0 : w / small;
}
function median(values) {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function weightedMedian(values, weights) {
  const pairs = values.map((v, i) => ({ v, w: weights[i] ?? 0 })).filter((p) => p.w > 0 && Number.isFinite(p.v)).sort((a, b) => a.v - b.v);
  const total = pairs.reduce((s, p) => s + p.w, 0);
  if (total <= 0) return median(values);
  let acc = 0;
  for (const p of pairs) {
    acc += p.w;
    if (acc >= total / 2) return p.v;
  }
  return pairs[pairs.length - 1].v;
}
function detectGutter(pieces, pageWidth) {
  if (pieces.length < 40 || pageWidth <= 0) return null;
  const step = 2;
  const bins = Math.ceil(pageWidth / step);
  const cover = new Array(bins).fill(0);
  for (const p of pieces) {
    const a = Math.max(0, Math.floor(p.x / step));
    const b = Math.min(bins - 1, Math.floor((p.x + Math.max(p.width, 1)) / step));
    for (let i = a; i <= b; i++) cover[i]++;
  }
  const peak = Math.max(...cover);
  if (peak === 0) return null;
  const quiet = Math.max(1, Math.floor(peak * 0.05));
  const lo = Math.max(0, Math.floor(pageWidth * 0.4 / step));
  const hi = Math.min(bins - 1, Math.ceil(pageWidth * 0.6 / step));
  let best = null;
  let start = -1;
  for (let i = lo; i <= hi + 1; i++) {
    const isQuiet = i <= hi && cover[i] <= quiet;
    if (isQuiet) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      const run = i - start;
      if (!best || run > best.run) best = { start, run };
      start = -1;
    }
  }
  if (!best || best.run * step < 8) return null;
  const x0 = best.start * step;
  const x1 = (best.start + best.run) * step;
  const left = pieces.filter((p) => p.x + p.width <= x0 + 1).length;
  const right = pieces.filter((p) => p.x >= x1 - 1).length;
  if (left < pieces.length * 0.25 || right < pieces.length * 0.25) return null;
  return { x0, x1 };
}
function mergeItemsToLines(pieces, tolerance, gutter) {
  const kept = pieces.filter((p) => p.str !== "" && Number.isFinite(p.x) && Number.isFinite(p.y));
  if (kept.length === 0) return [];
  const baseTol = tolerance ?? Math.max(1.2, median(kept.map((p) => p.fontSize)) * 0.35);
  const sorted = [...kept].sort((a, b) => Math.abs(a.y - b.y) > baseTol ? b.y - a.y : a.x - b.x);
  const groups = [];
  for (const p of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last[0].y - p.y) <= baseTol) last.push(p);
    else groups.push([p]);
  }
  const split = [];
  for (const g of groups) {
    if (!gutter || g.some((p) => p.x < gutter.x0 && p.x + p.width > gutter.x1)) {
      split.push(g);
      continue;
    }
    const left = g.filter((p) => p.x + p.width / 2 <= gutter.x0);
    const right = g.filter((p) => p.x + p.width / 2 > gutter.x0);
    if (left.length > 0 && right.length > 0) {
      split.push(left, right);
    } else {
      split.push(g);
    }
  }
  const lines = [];
  for (const g of split) {
    const ps = [...g].sort((a, b) => a.x - b.x);
    const fontSize = median(ps.map((p) => p.fontSize)) || ps[0].fontSize;
    let text = "";
    let cursor = ps[0].x;
    for (const p of ps) {
      const gap = p.x - cursor;
      if (text !== "" && gap > fontSize * 0.2 && !text.endsWith(" ") && !p.str.startsWith(" ")) text += " ";
      text += p.str;
      cursor = p.x + p.width;
    }
    text = text.replace(/\s+/g, " ").trim();
    if (text === "") continue;
    lines.push({
      text,
      x0: ps[0].x,
      x1: Math.max(...ps.map((p) => p.x + p.width)),
      y: median(ps.map((p) => p.y)),
      fontSize,
      column: 0
    });
  }
  return lines;
}
function detectColumnSplit(lines, pageWidth) {
  const body = lines.filter((l) => boxWidth({ x0: l.x0, y0: 0, x1: l.x1, y1: 0 }) > pageWidth * 0.05);
  if (body.length < 12) return null;
  const mid = pageWidth / 2;
  const band = pageWidth * 0.03;
  let crossing = 0;
  let left = 0;
  let right = 0;
  for (const l of body) {
    if (l.x0 < mid - band && l.x1 > mid + band) crossing++;
    else if (l.x1 <= mid + band) left++;
    else right++;
  }
  const total = body.length;
  if (crossing / total > 0.2) return null;
  if (left / total < 0.2 || right / total < 0.2) return null;
  return mid;
}
function orderLines(lines, pageWidth) {
  const split = detectColumnSplit(lines, pageWidth);
  if (split === null) {
    return [...lines].map((l) => ({ ...l, column: 0 })).sort((a, b) => b.y - a.y || a.x0 - b.x0);
  }
  const band = pageWidth * 0.03;
  const tagged = lines.map((l) => {
    const spans = l.x0 < split - band && l.x1 > split + band;
    const column = spans ? 0 : (l.x0 + l.x1) / 2 > split ? 1 : 0;
    return { ...l, column };
  });
  return tagged.sort((a, b) => a.column - b.column || b.y - a.y || a.x0 - b.x0);
}
var WORD_RE = /[A-Za-zÀ-ɏ]+/g;
function buildWordSet(texts) {
  const set = /* @__PURE__ */ new Set();
  for (const text of texts) {
    const found = text.match(WORD_RE);
    if (!found) continue;
    for (const w of found) if (w.length > 1) set.add(w.toLowerCase());
  }
  return set;
}
function joinHyphenated(prev, next, vocabulary) {
  const tail = /([A-Za-zÀ-ɏ]+)-$/.exec(prev);
  if (!tail) return null;
  const head = /^([a-zÀ-ɏ][A-Za-zÀ-ɏ]*)/.exec(next);
  if (!head) return null;
  if (!vocabulary) return prev.slice(0, -1) + next;
  const joined = (tail[1] + head[1]).toLowerCase();
  if (vocabulary.has(joined)) return prev.slice(0, -1) + next;
  return prev + next;
}
function isParagraphBreak(prev, next, leading, columnWidth) {
  if (prev.column !== next.column) return true;
  const gap = prev.y - next.y;
  if (gap > leading * 1.55) return true;
  if (Math.abs(prev.fontSize - next.fontSize) > 0.8) return true;
  const short = prev.x1 - prev.x0 < columnWidth * 0.72;
  const indented = next.x0 - prev.x0 > next.fontSize * 0.8;
  return short && indented;
}
function linesToParagraphs(lines, vocabulary) {
  if (lines.length === 0) return [];
  const gaps = [];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].column !== lines[i - 1].column) continue;
    const g = lines[i - 1].y - lines[i].y;
    if (g > 0 && g < 60) gaps.push(g);
  }
  const leading = median(gaps) || median(lines.map((l) => l.fontSize)) * 1.2 || 12;
  const columnWidth = median(lines.map((l) => l.x1 - l.x0)) * 1.35 || 1;
  const paragraphs = [];
  let current = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (current === "") {
      current = line.text;
    } else {
      const joined = joinHyphenated(current, line.text, vocabulary);
      current = joined !== null ? joined : current + " " + line.text;
    }
    const next = lines[i + 1];
    if (!next || isParagraphBreak(line, next, leading, columnWidth)) {
      paragraphs.push(current.trim());
      current = "";
    }
  }
  if (current.trim() !== "") paragraphs.push(current.trim());
  return paragraphs.filter((p) => p !== "");
}
function clusterBoxes(boxes, gap) {
  const parent = boxes.map((_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  const grown = boxes.map((b) => expandBox(b, gap, gap));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxesIntersect(grown[i], grown[j])) union(i, j);
    }
  }
  const acc = /* @__PURE__ */ new Map();
  for (let i = 0; i < boxes.length; i++) {
    const r = find(i);
    const cur = acc.get(r);
    if (cur) acc.set(r, { box: unionBox(cur.box, boxes[i]), count: cur.count + 1 });
    else acc.set(r, { box: { ...boxes[i] }, count: 1 });
  }
  return [...acc.values()];
}
function isPageFurniture(b, _pageWidth, pageHeight) {
  const h = boxHeight(b);
  const nearTop = b.y0 > pageHeight * 0.94;
  const nearBottom = b.y1 < pageHeight * 0.06;
  if ((nearTop || nearBottom) && h < pageHeight * 0.03) return true;
  return false;
}
function isHorizontalRule(b) {
  return boxHeight(b) <= 2.5 && boxWidth(b) >= 12;
}
function mergeCollinearRules(rules, yTolerance = 1.5, xGap = 12) {
  const sorted = [...rules].sort((a, b) => b.y1 - a.y1 || a.x0 - b.x0);
  const rows = [];
  for (const r of sorted) {
    const row = rows[rows.length - 1];
    if (row && Math.abs((row[0].y0 + row[0].y1) / 2 - (r.y0 + r.y1) / 2) <= yTolerance) row.push(r);
    else rows.push([r]);
  }
  const out = [];
  for (const row of rows) {
    const segments = [...row].sort((a, b) => a.x0 - b.x0);
    let current = segments[0];
    for (let i = 1; i < segments.length; i++) {
      if (segments[i].x0 - current.x1 <= xGap) current = unionBox(current, segments[i]);
      else {
        out.push(current);
        current = segments[i];
      }
    }
    out.push(current);
  }
  return out;
}
var CAPTION_RE = /^\s*(figure|fig\.?|table|tab\.?|附表|附图|图|表)\s*([0-9]+[a-z]?|[ivxlc]+)\b/i;
function parseCaptionLabel(text) {
  const m = CAPTION_RE.exec(text);
  if (!m) return null;
  const tail = text.slice(m[0].length).replace(/^[\s:.,)–—-]+/, "");
  if (/^(?:shows?|compares?|reports?|presents?|lists?|summari[sz]es?|illustrates?|indicates?|exhibits?|gives?|provides?|demonstrates?|contains?|describes?|reveals?|suggests?|confirms?|extends?|expands?|displays?|depicts?|outlines?|also|above|below|we|and\b|is\b|are\b|was\b|were\b|can)\b/i.test(tail)) return null;
  if (/^(?:[+−–-]?\d[\d.]*\s+){2}/.test(tail) || tail === "" && /[.,)]\s*$/.test(text)) return null;
  const head = m[1].toLowerCase();
  const kind = head.startsWith("tab") || head === "\u8868" || head === "\u9644\u8868" ? "table" : "figure";
  return { kind, label: m[2] };
}
function textLineBox(l) {
  return makeBox(l.x0, l.y - l.fontSize * 0.25, l.x1, l.y + l.fontSize * 0.85);
}
function findCaptionFor(box, lines, maxDistance = 72) {
  let best = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const parsed = parseCaptionLabel(l.text);
    if (!parsed) continue;
    const lineBox2 = makeBox(l.x0, l.y, l.x1, l.y + l.fontSize);
    if (xOverlapRatio(box, lineBox2) < 0.25) continue;
    const below = box.y0 - (l.y + l.fontSize);
    const above = l.y - box.y1;
    let distance;
    if (below >= -2 && below <= maxDistance) distance = Math.max(0, below);
    else if (above >= -2 && above <= maxDistance) distance = Math.max(0, above);
    else continue;
    const directional = parsed.kind === "table" ? above >= -2 : below >= -2;
    const score = directional ? distance / 2 : distance;
    if (!best || score < best.score) best = { line: l, index: i, kind: parsed.kind, label: parsed.label, score };
  }
  if (!best) return null;
  return { line: best.line, index: best.index, kind: best.kind, label: best.label };
}
function mergeOverlapping(items, threshold = 0.3) {
  const out = [];
  for (const it of items) {
    const hit = out.find((o) => overlapRatio(o.box, it.box) > threshold);
    if (hit) hit.box = unionBox(hit.box, it.box);
    else out.push({ ...it });
  }
  return out;
}
function groupTableRules(rules, captionBoxes = [], maxGap = 280) {
  const sorted = [...rules].sort((a, b) => b.y1 - a.y1);
  const used = new Array(sorted.length).fill(false);
  const out = [];
  const captionBetween = (top, bottom, box) => captionBoxes.some((c) => c.y0 < top - 2 && c.y1 > bottom + 2 && xOverlapRatio(c, box) > 0.15);
  for (let i = 0; i < sorted.length; i++) {
    if (used[i]) continue;
    let box = sorted[i];
    let count = 1;
    used[i] = true;
    for (let j = i + 1; j < sorted.length; j++) {
      if (used[j]) continue;
      if (xOverlapRatio(box, sorted[j]) < 0.55) continue;
      const ratio = Math.min(boxWidth(box), boxWidth(sorted[j])) / Math.max(boxWidth(box), boxWidth(sorted[j]));
      if (ratio < 0.8 || Math.abs(box.x0 - sorted[j].x0) > 8) continue;
      if (box.y0 - sorted[j].y1 > maxGap) continue;
      if (captionBetween(box.y0, sorted[j].y1, box)) break;
      box = unionBox(box, sorted[j]);
      used[j] = true;
      count++;
    }
    if (count >= 2) out.push(box);
  }
  return out;
}
function findCaptionSpans(lines, maxLines = 12, rules = []) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const parsed = parseCaptionLabel(lines[i].text);
    if (!parsed) {
      i++;
      continue;
    }
    const first = lines[i];
    let box = textLineBox(first);
    let end = i;
    for (let j = i + 1; j < lines.length && j - i < maxLines; j++) {
      if (/[.。！？!?]\s*$/.test(lines[j - 1].text)) break;
      const l = lines[j];
      if (rules.some((r) => r.y1 < lines[j - 1].y && r.y0 > l.y && xOverlapRatio(r, textLineBox(first)) > 0.3)) break;
      if (l.column !== first.column) break;
      if (parseCaptionLabel(l.text) !== null) break;
      if (Math.abs(l.fontSize - first.fontSize) > 0.6) break;
      if (lines[j - 1].y - l.y <= 0 || lines[j - 1].y - l.y > first.fontSize * 1.8) break;
      if (xOverlapRatio(textLineBox(first), textLineBox(l)) < 0.3) break;
      box = unionBox(box, textLineBox(l));
      end = j;
    }
    out.push({ index: i, endIndex: end, kind: parsed.kind, label: parsed.label, box });
    i = end + 1;
  }
  return out;
}
function estimateColumnWidth(lines) {
  const widths = lines.map((l) => l.x1 - l.x0).filter((w) => w > 0);
  if (widths.length === 0) return 0;
  const m = median(widths);
  const upper = widths.filter((w) => w >= m);
  return median(upper) || m;
}
function isBodyTextLine(line, box, opts) {
  if (parseCaptionLabel(line.text) !== null) return false;
  if (boxWidth(box) < opts.columnWidth * 0.55) return false;
  if (line.fontSize < opts.bodyFontSize * 0.75) return false;
  return !opts.clusters.some((c) => containedRatio(box, expandBox(c, 3, 3)) > 0.6);
}
function markBodyTextLines(lines, opts) {
  const boxes = lines.map(textLineBox);
  const flags = lines.map((l, i) => isBodyTextLine(l, boxes[i], opts));
  for (let i = 1; i < lines.length; i++) {
    if (flags[i]) continue;
    const prev = lines[i - 1];
    const l = lines[i];
    if (!flags[i - 1] || prev.column !== l.column) continue;
    if (parseCaptionLabel(l.text) !== null) continue;
    if (l.fontSize < opts.bodyFontSize * 0.75) continue;
    const gap = prev.y - l.y;
    if (gap <= 0 || gap > l.fontSize * 2.2) continue;
    if (Math.abs(l.x0 - prev.x0) > l.fontSize * 2) continue;
    if (opts.clusters.some((c) => containedRatio(boxes[i], expandBox(c, 3, 3)) > 0.6)) continue;
    flags[i] = true;
  }
  return flags;
}
function anchorFiguresByCaption(lines, opts) {
  const captions = findCaptionSpans(lines, 12, opts.rules);
  if (captions.length === 0) return [];
  const margin = opts.margin ?? 6;
  const page = makeBox(0, 0, opts.pageWidth, opts.pageHeight);
  const boxes = lines.map(textLineBox);
  const inCaption = new Array(lines.length).fill(-1);
  captions.forEach((c, ci) => {
    for (let i = c.index; i <= c.endIndex; i++) inCaption[i] = ci;
  });
  const body = markBodyTextLines(lines, opts);
  const stops = lines.map(
    (_l, i) => inCaption[i] >= 0 || isPageFurniture(boxes[i], opts.pageWidth, opts.pageHeight) || body[i]
  );
  const out = [];
  for (let ci = 0; ci < captions.length; ci++) {
    const cap = captions[ci];
    if (cap.kind === "table") {
      const tables = groupTableRules(opts.rules ?? [], captions.map((c) => c.box));
      const adjacent = tables.filter((b) => {
        const distance = Math.min(Math.abs(b.y0 - cap.box.y1), Math.abs(cap.box.y0 - b.y1));
        return xOverlapRatio(b, cap.box) >= 0.65 && distance <= 36 && boxHeight(b) >= 12 && boxWidth(b) >= 40 && (b.y0 >= cap.box.y1 - 2 || b.y1 <= cap.box.y0 + 3);
      }).sort((a, b) => Math.min(Math.abs(a.y0 - cap.box.y1), Math.abs(a.y1 - cap.box.y0)) - Math.min(Math.abs(b.y0 - cap.box.y1), Math.abs(b.y1 - cap.box.y0)));
      if (adjacent.length) {
        let b = adjacent[0];
        for (const l of [...lines].sort((a, b2) => b2.y - a.y)) {
          if (l.y >= b.y0 || b.y0 - l.y > 14 || l.fontSize >= opts.bodyFontSize * 0.95 || parseCaptionLabel(l.text) || l.x0 < b.x0 - 3 || l.x1 > b.x1 + 3) continue;
          b = unionBox(b, textLineBox(l));
        }
        const box = clampBox(expandBox(b, 3, 3), page);
        if (b.y1 <= cap.box.y0 + 3) box.y1 = Math.min(box.y1, cap.box.y0 - 1);
        else box.y0 = Math.max(box.y0, cap.box.y1 + 1);
        out.push({ caption: cap, box, band: box, elements: 1 });
        continue;
      }
    }
    if (cap.kind === "figure" && boxWidth(cap.box) < opts.pageWidth * 0.28) {
      const sidePrimitives = opts.graphics.filter((b) => b.x0 >= cap.box.x1 + 2 && b.y0 >= cap.box.y0 - 18 && b.y1 <= cap.box.y1 + 18);
      const sides = [...opts.clusters, ...clusterBoxes(sidePrimitives, 8).map((c) => c.box)].filter(
        (b) => b.x0 >= cap.box.x1 - 2 && b.x0 - cap.box.x1 < 100 && boxWidth(b) > boxWidth(cap.box) && boxHeight(b) > 25 && yContainedRatio(cap.box, b.y0 - 12, b.y1 + 12) > 0.3
      ).sort((a, b) => boxArea(b) - boxArea(a));
      if (sides.length) {
        const box = clampBox(expandBox(sides[0], margin, margin), page);
        box.x0 = Math.max(box.x0, cap.box.x1 + 2);
        out.push({ caption: cap, box, band: box, elements: 1 });
        continue;
      }
    }
    const capWidth = boxWidth(cap.box);
    const slack = Math.max(24, capWidth * 0.12);
    const g = opts.gutter;
    const crossesRaster = (opts.rasters ?? []).some((b) => g && b.x0 < g.x0 && b.x1 > g.x1 && b.y0 >= cap.box.y1 - 2 && b.y0 - cap.box.y1 < 30 && xOverlapRatio(b, cap.box) > 0.8);
    const spansGutter = crossesRaster || (g ? cap.box.x0 < g.x0 && cap.box.x1 > g.x1 : true);
    const clampX = (x0, x1) => {
      let a = Math.max(0, x0);
      let b = Math.min(opts.pageWidth, x1);
      if (g && !spansGutter) {
        if (cap.box.x1 <= g.x1) b = Math.min(b, g.x1);
        else a = Math.max(a, g.x0);
      }
      return [a, b];
    };
    const up = cap.kind !== "table";
    const from = up ? cap.box.y1 : cap.box.y0;
    let [searchX0, searchX1] = clampX(cap.box.x0 - slack, cap.box.x1 + slack);
    let region = null;
    for (let round = 0; round < 3; round++) {
      const searchX = makeBox(searchX0, 0, searchX1, opts.pageHeight);
      let limit = up ? opts.pageHeight : 0;
      for (const previous of out) {
        if (xOverlapRatio(previous.box, searchX) < 0.25) continue;
        if (up && previous.box.y0 >= from) limit = Math.min(limit, previous.box.y0 - margin);
        if (!up && previous.box.y1 <= from) limit = Math.max(limit, previous.box.y1 + margin);
      }
      for (let i = 0; i < lines.length; i++) {
        if (inCaption[i] === ci) continue;
        if (!stops[i]) continue;
        const lb = boxes[i];
        if (xOverlapRatio(lb, searchX) < 0.25) continue;
        if (up) {
          if (lb.y0 >= from - 1) limit = Math.min(limit, lb.y0);
        } else if (lb.y1 <= from + 1) {
          limit = Math.max(limit, lb.y1);
        }
      }
      const bandY0 = Math.max(up ? from : limit, opts.pageHeight * 0.06);
      const bandY1 = Math.min(up ? limit : from, opts.pageHeight * 0.94);
      if (bandY1 - bandY0 < 12) break;
      const band = makeBox(searchX0, bandY0, searchX1, bandY1);
      const inBand = (b, minY) => yContainedRatio(b, bandY0, bandY1) >= minY && xOverlapRatio(b, band) >= 0.5;
      const picked = [];
      for (const b of opts.graphics) if (inBand(b, 0.5)) picked.push(b);
      for (const c of opts.clusters) if (inBand(c, 0.7)) picked.push(c);
      for (let i = 0; i < lines.length; i++) {
        if (inCaption[i] >= 0 || stops[i]) continue;
        if (containedRatio(boxes[i], band) >= 0.6) picked.push(boxes[i]);
      }
      if (picked.length === 0) break;
      const gapLimit = Math.max(20, opts.bodyFontSize * 2.2);
      const ordered = [...picked].sort((a, b) => up ? a.y0 - b.y0 : b.y1 - a.y1);
      const run = [ordered[0]];
      let frontier = up ? ordered[0].y1 : ordered[0].y0;
      for (let k = 1; k < ordered.length; k++) {
        const e = ordered[k];
        const gap = up ? e.y0 - frontier : frontier - e.y1;
        if (gap > gapLimit) break;
        run.push(e);
        frontier = up ? Math.max(frontier, e.y1) : Math.min(frontier, e.y0);
      }
      const union = run.reduce(unionBox);
      let box = clampBox(clampBox(expandBox(union, margin, margin), band), page);
      for (let i = 0; i < lines.length; i++) {
        if (inCaption[i] < 0 && !stops[i]) continue;
        const lb = boxes[i];
        if (lb.x1 <= union.x0) box.x0 = Math.max(box.x0, Math.min(union.x0, lb.x1 + 2));
        if (lb.x0 >= union.x1) box.x1 = Math.min(box.x1, Math.max(union.x1, lb.x0 - 2));
        if (lb.y1 <= union.y0) box.y0 = Math.max(box.y0, Math.min(union.y0, lb.y1 + 2));
        if (lb.y0 >= union.y1) box.y1 = Math.min(box.y1, Math.max(union.y1, lb.y0 - 2));
      }
      box = clampBox(box, page);
      region = { box, band, elements: picked.length };
      const [nx0, nx1] = clampX(Math.min(searchX0, union.x0), Math.max(searchX1, union.x1));
      if (nx0 === searchX0 && nx1 === searchX1) break;
      searchX0 = nx0;
      searchX1 = nx1;
    }
    if (region) out.push({ caption: cap, ...region });
  }
  return out;
}
function dedupeRegions(items, threshold = 0.8) {
  const out = [];
  for (const it of items) {
    const hit = out.find((o) => overlapRatio(o.box, it.box) >= threshold);
    if (hit) hit.box = unionBox(hit.box, it.box);
    else out.push({ ...it });
  }
  return out;
}

// src/services/pdf.ts
function documentSource(backend, bytes) {
  return {
    data: new Uint8Array(bytes.slice(0)),
    isEvalSupported: false,
    useSystemFonts: false,
    ...backend.documentParams ?? {}
  };
}
var OBSIDIAN_PDFJS_PARAMS = {
  cMapUrl: "/lib/pdfjs/cmaps/",
  cMapPacked: true,
  standardFontDataUrl: "/lib/pdfjs/standard_fonts/",
  wasmUrl: "/lib/pdfjs/wasm/"
};
async function obsidianBackend() {
  const obsidian = requireObsidian();
  const loadPdfJs = obsidian.loadPdfJs;
  if (typeof loadPdfJs !== "function") {
    throw new Error("Obsidian \u6CA1\u6709\u63D0\u4F9B loadPdfJs()\uFF0C\u65E0\u6CD5\u89E3\u6790 PDF\u3002");
  }
  const lib = await loadPdfJs();
  if (!lib || typeof lib.getDocument !== "function") {
    throw new Error("loadPdfJs() \u8FD4\u56DE\u7684\u4E0D\u662F pdf.js \u6A21\u5757\u3002");
  }
  return {
    lib,
    documentParams: { ...OBSIDIAN_PDFJS_PARAMS },
    createCanvas(width, height) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("\u65E0\u6CD5\u521B\u5EFA 2D \u753B\u5E03\u4E0A\u4E0B\u6587\u3002");
      return {
        context,
        toPngBytes() {
          return new Promise((resolve, reject) => {
            canvas.toBlob((blob) => {
              if (!blob) {
                reject(new Error("\u753B\u5E03\u5BFC\u51FA PNG \u5931\u8D25\u3002"));
                return;
              }
              void blob.arrayBuffer().then(resolve, reject);
            }, "image/png");
          });
        }
      };
    }
  };
}
var defaultBackend = null;
function resolveBackend(backend) {
  if (backend) return Promise.resolve(backend);
  if (!defaultBackend) {
    defaultBackend = obsidianBackend().catch((e) => {
      defaultBackend = null;
      throw e;
    });
  }
  return defaultBackend;
}
function figureLayoutLines(page) {
  if (!page.pieces?.length) return page.lines;
  const mid = page.width / 2;
  const rightCaption = page.pieces.find((p) => p.x > mid && /^(?:Figure|Fig\.?|Table)\s*(?:\d|[IVX]+\b|$)/i.test(p.str.trim()));
  const localGutter = rightCaption ? { x0: rightCaption.x - 5, x1: rightCaption.x - 2 } : { x0: mid - 2, x1: mid + 2 };
  const lines = mergeItemsToLines(
    page.pieces.filter((p) => p.str.trim() !== ""),
    void 0,
    detectGutter(page.pieces, page.width) ?? localGutter
  );
  return lines.map((l) => ({ ...l, column: l.x0 >= mid ? 1 : 0 })).sort((a, b) => a.column - b.column || b.y - a.y || a.x0 - b.x0);
}
function toPieces(items) {
  const out = [];
  for (const raw of items) {
    const it = raw;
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
      fontName: typeof it.fontName === "string" ? it.fontName : ""
    });
  }
  return out;
}
async function extractPdf(bytes, options = {}) {
  const startedAt = Date.now();
  const backend = await resolveBackend(options.backend);
  const doc = await backend.lib.getDocument(documentSource(backend, bytes)).promise;
  try {
    const wanted = options.pages && options.pages.length > 0 ? options.pages.filter((n) => n >= 1 && n <= doc.numPages) : Array.from({ length: doc.numPages }, (_, i) => i + 1);
    const pages = [];
    for (const n of wanted) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const pieces = toPieces(content.items);
      const merged = mergeItemsToLines(pieces, void 0, detectGutter(pieces, viewport.width));
      const lines = orderLines(merged, viewport.width);
      pages.push({
        index: n,
        width: viewport.width,
        height: viewport.height,
        pieces,
        lines,
        twoColumn: lines.some((l) => l.column === 1)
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
      durationMs: Date.now() - startedAt
    });
    return { pageCount: doc.numPages, pages };
  } finally {
    try {
      await doc.destroy?.();
    } catch {
    }
  }
}
function toPlainText(doc, options = {}) {
  const wanted = options.pages && options.pages.length > 0 ? new Set(options.pages) : null;
  const chunks = [];
  const vocabulary = buildWordSet(doc.pages.flatMap((p) => p.lines.map((l) => l.text)));
  for (const page of doc.pages) {
    if (wanted && !wanted.has(page.index)) continue;
    const paragraphs = linesToParagraphs(page.lines, vocabulary);
    const head = options.pageMarkers === false ? "" : `=== Page ${page.index} ===

`;
    chunks.push(head + paragraphs.join("\n\n"));
  }
  let text = chunks.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
  if (options.maxChars && text.length > options.maxChars) text = text.slice(0, options.maxChars);
  return text;
}
var IDENTITY = [1, 0, 0, 1, 0, 0];
function applyMatrix(m, x, y) {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}
function boxFromCorners(points) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return makeBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
}
async function extractGraphics(bytes, options = {}) {
  const backend = await resolveBackend(options.backend);
  const { OPS, Util } = backend.lib;
  const doc = await backend.lib.getDocument(documentSource(backend, bytes)).promise;
  try {
    const wanted = options.pages && options.pages.length > 0 ? options.pages.filter((n) => n >= 1 && n <= doc.numPages) : Array.from({ length: doc.numPages }, (_, i) => i + 1);
    const out = [];
    const imageOps = new Set(
      [
        OPS.paintImageXObject,
        OPS.paintImageXObjectRepeat,
        OPS.paintInlineImageXObject,
        OPS.paintImageMaskXObject,
        OPS.paintJpegXObject
      ].filter((v) => typeof v === "number")
    );
    for (const n of wanted) {
      const page = await doc.getPage(n);
      const list = await page.getOperatorList();
      let ctm = IDENTITY.slice();
      const stack = [];
      const rasters = [];
      const vectors = [];
      for (let i = 0; i < list.fnArray.length; i++) {
        const fn = list.fnArray[i];
        const args = list.argsArray[i];
        if (fn === OPS.save) {
          stack.push(ctm.slice());
        } else if (fn === OPS.restore) {
          ctm = stack.pop() ?? IDENTITY.slice();
        } else if (fn === OPS.transform) {
          if (Array.isArray(args) && args.length >= 6) ctm = Util.transform(ctm, args.map(Number));
        } else if (fn === OPS.paintFormXObjectBegin) {
          stack.push(ctm.slice());
          const a = args;
          if (Array.isArray(a) && Array.isArray(a[0])) ctm = Util.transform(ctm, a[0].map(Number));
        } else if (fn === OPS.paintFormXObjectEnd) {
          ctm = stack.pop() ?? IDENTITY.slice();
        } else if (imageOps.has(fn)) {
          rasters.push(
            boxFromCorners([
              applyMatrix(ctm, 0, 0),
              applyMatrix(ctm, 1, 0),
              applyMatrix(ctm, 0, 1),
              applyMatrix(ctm, 1, 1)
            ])
          );
        } else if (fn === OPS.constructPath) {
          const a = args;
          const mm = a?.[2];
          if (mm && mm.length >= 4) {
            const [minX, minY, maxX, maxY] = [Number(mm[0]), Number(mm[1]), Number(mm[2]), Number(mm[3])];
            if ([minX, minY, maxX, maxY].every((v) => Number.isFinite(v))) {
              vectors.push(
                boxFromCorners([
                  applyMatrix(ctm, minX, minY),
                  applyMatrix(ctm, maxX, minY),
                  applyMatrix(ctm, minX, maxY),
                  applyMatrix(ctm, maxX, maxY)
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
    }
  }
}
var lineBox = textLineBox;
function absorbLines(box, lines, minContain) {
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
function detectFigures(doc, graphics, options = {}) {
  const minAreaRatio = options.minAreaRatio ?? 0.012;
  const maxAreaRatio = options.maxAreaRatio ?? 0.8;
  const minWidth = options.minWidth ?? 40;
  const minHeight = options.minHeight ?? 24;
  const maxAspect = options.maxAspect ?? 9;
  const rasterGap = options.rasterGap ?? 6;
  const vectorGap = options.vectorGap ?? 14;
  const captionedMaxAreaRatio = Math.max(maxAreaRatio, 0.92);
  const byPage = /* @__PURE__ */ new Map();
  for (const g of graphics) byPage.set(g.page, g);
  const out = [];
  const pageWords = buildWordSet(doc.pages.flatMap((p) => p.lines.map((l) => l.text)));
  const docFontSize = documentBodyFontSize(doc);
  for (const page of doc.pages) {
    const g = byPage.get(page.index);
    if (!g) continue;
    const pageBox = makeBox(0, 0, page.width, page.height);
    const pageArea = page.width * page.height;
    const keep = (b) => !isPageFurniture(b, page.width, page.height) && boxArea(b) <= pageArea * maxAreaRatio;
    const rasters = g.rasters.filter(keep).filter((b) => boxArea(b) > 0);
    const allVectors = g.vectors.filter(keep).filter((b) => boxArea(b) >= 0);
    const rules = mergeCollinearRules(allVectors.filter(isHorizontalRule));
    const shapes = allVectors.filter((b) => !isHorizontalRule(b));
    const lines = figureLayoutLines(page);
    const spans = findCaptionSpans(lines, 12, rules);
    const spanAt = new Map(spans.map((s) => [s.index, s]));
    const candidates = [];
    for (const c of clusterBoxes(rasters, rasterGap)) {
      candidates.push({ box: c.box, source: "raster" });
    }
    for (const c of clusterBoxes(shapes, vectorGap)) {
      if (c.count < 3) continue;
      candidates.push({ box: c.box, source: "vector" });
    }
    for (const group of groupTableRules(rules, spans.map((s) => s.box))) {
      candidates.push({ box: group, source: "rule" });
    }
    const grown = candidates.map((c) => ({
      ...c,
      box: clampBox(absorbLines(c.box, lines, c.source === "rule" ? 0.8 : 0.85), pageBox)
    }));
    const merged = mergeOverlapping(grown, 0.3);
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
      rasters
    });
    const pageOut = [];
    const consumed = new Array(merged.length).fill(false);
    for (const a of anchored) {
      let bbox = a.box;
      for (let i = 0; i < merged.length; i++) {
        const c = merged[i].box;
        if (containedRatio(c, a.band) >= 0.7 && containedRatio(c, a.box) >= 0.5 && boxesIntersect(expandBox(a.box, 4, 4), c)) {
          bbox = unionBox(bbox, c);
          consumed[i] = true;
        } else if (overlapRatio(c, a.box) > 0.35) {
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
        source: "caption"
      });
    }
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
      const span = cap ? spanAt.get(cap.index) : void 0;
      if (!cap && cand.source !== "raster") continue;
      if (cap && pageOut.some((r) => r.kind === cap.kind && r.label === cap.label)) continue;
      if (!cap && page.index === 1 && b.y1 > page.height * 0.88 && boxWidth(b) > page.width * 0.6) continue;
      if (!cap && cand.source !== "raster" && boxWidth(b) < page.width * 0.25) continue;
      const bbox = span ? shrinkAwayFromCaption(b, span.box) : b;
      if (boxWidth(bbox) < minWidth || boxHeight(bbox) < minHeight) continue;
      pageOut.push({
        page: page.index,
        bbox,
        kind: cap ? cap.kind : cand.source === "rule" ? "table" : "figure",
        caption: span ? captionTextOf(span, lines, pageWords) : void 0,
        label: cap?.label,
        source: cand.source
      });
    }
    for (const r of dedupeRegions(pageOut.map((r2) => ({ ...r2, box: r2.bbox })))) {
      const { box, ...rest } = r;
      out.push({ ...rest, bbox: box });
    }
  }
  return out.sort((a, b) => a.page - b.page || b.bbox.y1 - a.bbox.y1);
}
function shrinkAwayFromCaption(box, caption) {
  if (caption.y1 <= box.y0 + 1 || caption.y0 >= box.y1 - 1) return box;
  const centerCaption = (caption.y0 + caption.y1) / 2;
  const centerBox = (box.y0 + box.y1) / 2;
  if (centerCaption < centerBox) return { ...box, y0: Math.max(box.y0, caption.y1 + 2) };
  return { ...box, y1: Math.min(box.y1, caption.y0 - 2) };
}
function captionTextOf(span, lines, vocabulary) {
  const parts = [];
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
function documentBodyFontSize(doc) {
  const lines = doc.pages.flatMap((p) => p.lines);
  return weightedMedian(lines.map((l) => l.fontSize), lines.map((l) => l.text.length));
}
var MAX_REGION_PIXELS = 4e7;
async function renderRegion(bytes, pageNumber, bbox, scale = 4, backend) {
  const be = await resolveBackend(backend);
  const doc = await be.lib.getDocument(documentSource(be, bytes)).promise;
  try {
    const page = await doc.getPage(pageNumber);
    const area = Math.max(1, (bbox.x1 - bbox.x0) * (bbox.y1 - bbox.y0));
    const capped = Math.min(scale, Math.sqrt(MAX_REGION_PIXELS / area));
    const viewport = page.getViewport({ scale: Math.max(0.5, capped) });
    const topLeft = viewport.convertToViewportPoint(bbox.x0, bbox.y1);
    const bottomRight = viewport.convertToViewportPoint(bbox.x1, bbox.y0);
    const left = Math.floor(Math.min(topLeft[0], bottomRight[0]));
    const top = Math.floor(Math.min(topLeft[1], bottomRight[1]));
    const width = Math.max(1, Math.ceil(Math.max(topLeft[0], bottomRight[0])) - left);
    const height = Math.max(1, Math.ceil(Math.max(topLeft[1], bottomRight[1])) - top);
    const surface = be.createCanvas(width, height);
    const ctx = surface.context;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    await page.render({
      canvasContext: ctx,
      viewport,
      transform: [1, 0, 0, 1, -left, -top],
      background: "rgba(0,0,0,0)",
      intent: "print"
    }).promise;
    page.cleanup?.();
    return await surface.toPngBytes();
  } finally {
    try {
      await doc.destroy?.();
    } catch {
    }
  }
}

// src/core/chunking.ts
function paragraphSpans(lines, vocabulary) {
  if (lines.length === 0) return [];
  const gaps = [];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].column !== lines[i - 1].column) continue;
    const g = lines[i - 1].y - lines[i].y;
    if (g > 0 && g < 60) gaps.push(g);
  }
  const leading = median(gaps) || median(lines.map((l) => l.fontSize)) * 1.2 || 12;
  const columnWidth = median(lines.map((l) => l.x1 - l.x0)) * 1.35 || 1;
  const out = [];
  let current = "";
  let start = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (current === "") {
      current = line.text;
      start = i;
    } else {
      const joined = joinHyphenated(current, line.text, vocabulary);
      current = joined !== null ? joined : current + " " + line.text;
    }
    const next = lines[i + 1];
    if (!next || isParagraphBreak(line, next, leading, columnWidth)) {
      const text = current.trim();
      if (text !== "") out.push({ text, start, end: i + 1 });
      current = "";
    }
  }
  if (current.trim() !== "") out.push({ text: current.trim(), start, end: lines.length });
  return out;
}
function normalize(s) {
  return s.replace(/\s+/g, " ").trim();
}
function regionColumn(fig, page) {
  if (!page.twoColumn) return 0;
  const width = fig.bbox.x1 - fig.bbox.x0;
  if (width > page.width * 0.6) return 0;
  return (fig.bbox.x0 + fig.bbox.x1) / 2 > page.width / 2 ? 1 : 0;
}
function captionLineIndex(fig, page) {
  if (!fig.caption) return null;
  const caption = normalize(fig.caption);
  let best = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < page.lines.length; i++) {
    const text = normalize(page.lines[i].text);
    if (text.length < 4) continue;
    if (parseCaptionLabel(text) === null) continue;
    const head = text.slice(0, Math.max(4, Math.min(text.length - 1, 24)));
    if (!caption.startsWith(head)) continue;
    const line = page.lines[i];
    const distance = Math.min(Math.abs(line.y - fig.bbox.y0), Math.abs(line.y - fig.bbox.y1));
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  return best;
}
function geometricAnchor(fig, page) {
  const column = regionColumn(fig, page);
  for (let i = 0; i < page.lines.length; i++) {
    const l = page.lines[i];
    if (l.column > column) return i;
    if (l.column === column && l.y < fig.bbox.y0) return i;
  }
  return page.lines.length;
}
function figureAnchor(fig, page) {
  const byCaption = captionLineIndex(fig, page);
  return byCaption !== null ? byCaption : geometricAnchor(fig, page);
}
var REFERENCE_HEAD = /^(?:\d+\.?\s+)?(References|Bibliography|REFERENCES|BIBLIOGRAPHY|参考文献)(?![A-Za-z])/;
var APPENDIX_HEAD = /^(?:\d+\.?\s+)?(Appendix|APPENDIX|Appendices|Supplementary|SUPPLEMENTARY|附录)(?![A-Za-z])/;
function isReferencesStart(paragraph) {
  const t = paragraph.trim();
  const m = REFERENCE_HEAD.exec(t);
  if (!m) return false;
  const rest = t.slice(m[0].length).trim();
  if (rest === "") return true;
  return /^[[\d]/.test(rest) || /^[A-Z][A-Za-z'`’-]+,\s/.test(rest);
}
var APPENDIX_LETTER_NUMBERED = /^[A-Z](?:\.\d+)+\.?\s+\S/;
var APPENDIX_LETTER_BARE = /^[A-Z]\s+(\S.*)$/;
function isLetteredAppendixStart(paragraph) {
  const t = paragraph.trim();
  if (t.length === 0 || t.length > 120) return false;
  if (APPENDIX_LETTER_NUMBERED.test(t)) return true;
  const m = APPENDIX_LETTER_BARE.exec(t);
  if (!m) return false;
  const rest = m[1];
  return /[A-Z]/.test(rest) && !/[a-z]/.test(rest);
}
function isAppendixStart(paragraph) {
  const t = paragraph.trim();
  if (t.length > 120) return false;
  return APPENDIX_HEAD.test(t) || isLetteredAppendixStart(t);
}
function findReferenceRange(paragraphs) {
  const floor = Math.floor(paragraphs.length * 0.3);
  let start = -1;
  for (let i = paragraphs.length - 1; i >= floor; i--) {
    if (isReferencesStart(paragraphs[i])) {
      start = i;
      break;
    }
  }
  if (start < 0) return null;
  let end = paragraphs.length;
  for (let i = start + 1; i < paragraphs.length; i++) {
    if (isAppendixStart(paragraphs[i])) {
      end = i;
      break;
    }
  }
  return { start, end };
}
function buildTranslationSource(doc, figures, options = {}) {
  const blocks = [];
  const vocabulary = buildWordSet(doc.pages.flatMap((p) => p.lines.map((l) => l.text)));
  for (const page of doc.pages) {
    if (options.pageMarkers) blocks.push({ kind: "marker", text: `=== Page ${page.index} ===` });
    const spans = paragraphSpans(page.lines, vocabulary);
    const anchors = figures.filter((f) => f.page === page.index).map((figure) => ({ index: figureAnchor(figure, page), figure })).sort((a, b) => a.index - b.index);
    let ai = 0;
    for (const span of spans) {
      while (ai < anchors.length && anchors[ai].index < span.end) {
        blocks.push({ kind: "figure", figure: anchors[ai].figure });
        ai++;
      }
      blocks.push({ kind: "text", text: span.text });
    }
    while (ai < anchors.length) {
      blocks.push({ kind: "figure", figure: anchors[ai].figure });
      ai++;
    }
  }
  const strings = blocks.map((b) => b.kind === "text" ? b.text : "");
  const range = findReferenceRange(strings);
  const body = range ? [...blocks.slice(0, range.start), ...blocks.slice(range.end)] : blocks;
  const refBlocks = range ? blocks.slice(range.start, range.end) : [];
  const droppedFigures = refBlocks.filter((b) => b.kind === "figure").length;
  const placed = [];
  const pieces = [];
  let paragraphCount = 0;
  for (const b of body) {
    if (b.kind === "figure") {
      const n = placed.length + 1;
      placed.push({ n, figure: b.figure });
      pieces.push(`[[FIGURE:${n}]]`);
    } else if (b.kind === "marker") {
      pieces.push(b.text);
    } else {
      paragraphCount++;
      pieces.push(b.text);
    }
  }
  return {
    text: pieces.join("\n\n").trim(),
    references: refBlocks.filter((b) => b.kind === "text").map((b) => b.text).join("\n\n").trim(),
    figures: placed,
    paragraphCount,
    droppedFigures
  };
}

// src/core/sections.ts
var SECTION_ORDER = ["\u6458\u8981", "\u8BB2\u89E3", "\u7AE0\u8282\u6982\u62EC", "\u4E2D\u6587\u8BD1\u6587", "\u95EE\u7B54"];
var FENCE_RE = /^ {0,3}(`{3,}|~{3,})/;
var HEADING_LINE_RE = /^ {0,3}(#{1,6})[ \t]+(\S.*?)[ \t]*$/;
function scanHeadings(markdown) {
  const out = [];
  let fence = null;
  let offset = 0;
  for (const line of markdown.split("\n")) {
    const start = offset;
    offset += line.length + 1;
    const f = FENCE_RE.exec(line);
    if (fence !== null) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && line.slice(f[0].length).trim() === "") {
        fence = null;
      }
      continue;
    }
    if (f) {
      fence = f[1];
      continue;
    }
    const m = HEADING_LINE_RE.exec(line);
    if (!m) continue;
    out.push({ index: start, lineEnd: start + line.length, level: m[1].length, text: m[2] });
  }
  return out;
}
function findSection(markdown, heading, level = 2) {
  const heads = scanHeadings(markdown);
  const want = heading.trim();
  const i = heads.findIndex((h) => h.level === level && h.text.trim() === want);
  if (i < 0) return null;
  const next = heads.slice(i + 1).find((h) => h.level <= level);
  return { start: heads[i].index, end: next ? next.index : markdown.length };
}
function block(heading, body, level) {
  const text = body.trim();
  const hashes = "#".repeat(level);
  return text === "" ? `${hashes} ${heading}
` : `${hashes} ${heading}

${text}
`;
}
function insertAt(markdown, pos, text) {
  const before = markdown.slice(0, pos);
  const after = markdown.slice(pos).replace(/^\n+/, "");
  const head = before.trim() === "" ? before.replace(/\n*$/, "") : before.replace(/\n*$/, "\n\n");
  return head + text + (after === "" ? "" : "\n" + after);
}
function spliceSection(markdown, range, text) {
  const after = markdown.slice(range.end);
  return markdown.slice(0, range.start) + text + (after === "" ? "" : "\n" + after.replace(/^\n+/, ""));
}
function upsertOrderedSection(markdown, name, body, mode = "replace", opts = {}) {
  const level = opts.level ?? 2;
  const order = opts.order ?? SECTION_ORDER;
  const found = findSection(markdown, name, level);
  if (found) {
    if (mode === "append") {
      const current = markdown.slice(found.start, found.end).replace(/\s+$/, "");
      const added = body.trim();
      const merged = added === "" ? current + "\n" : `${current}

${added}
`;
      return spliceSection(markdown, found, merged);
    }
    return spliceSection(markdown, found, block(name, body, level));
  }
  const text = block(name, body, level);
  const idx = order.indexOf(name);
  if (idx >= 0) {
    for (let i = idx - 1; i >= 0; i--) {
      const anchor = findSection(markdown, order[i], level);
      if (anchor) return insertAt(markdown, anchor.end, text);
    }
    for (let i = idx + 1; i < order.length; i++) {
      const anchor = findSection(markdown, order[i], level);
      if (anchor) return insertAt(markdown, anchor.start, text);
    }
  }
  return insertAt(markdown, markdown.length, text);
}

// src/core/paper-pipeline.ts
function asText(value) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}
function collapse(value) {
  return value.replace(/\s+/g, " ").trim();
}
function asTextList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((v) => collapse(asText(v))).filter((v) => v !== "");
}
function asYear(value) {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string") {
    const m = /\b(1[89]\d{2}|20\d{2}|21\d{2})\b/.exec(value);
    if (m) return Number(m[1]);
  }
  return null;
}
function asConfidence(value) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}
function cleanDoi(raw) {
  let s = asText(raw);
  s = s.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
  s = s.replace(/^doi\s*:\s*/i, "");
  return s.trim();
}
function cleanArxivId(raw) {
  return asText(raw).replace(/^arxiv\s*:\s*/i, "").trim();
}
function arxivIdWithoutVersion(id) {
  return id.replace(/v\d+$/i, "");
}
var NOT_ACRONYM_WORDS = new Set(
  "a an and are as at be been but by can did do for from had has have how in into is it its may more most no nor not of off on once one only onto or our out over per so than that the their them then there these they this those to two up upon use used uses via vs was way we were what when which who why will with you your able ache aid aim aims all also any base bases best beta bias big bio body both case cell chip code cold come cool core cost data deep does dual each early easy edge ends even ever face fact fair fast few fine flat flow form four free full game gap gaps gene goal gold good grid hand hard head heat help here high hold hope huge idea if item join just keep key keys kind know lack land last late law laws lead left less life like line link list live load long look loop loss low made main make many map maps mask mass mean meet mesh mind mini mode move much must name near need new next nine node none note noun null off often okay old open pair part past path peak pick plan play plot plus poor pose post pre push rank rate read real rely rest rich rise risk road role room root rule safe same save scan seed seek seen self sets set shot show side sign site size skin slow soft sole some sort span spot star stay step stop sub such sure take talk task team tell tend term test text thin thus tied time tiny tool top tour town tree true tune turn twin type unit urge user vary vast very view vote wait wake walk wall want warm wave ways weak wear week well wide wild wind wing wise wish word work wrap year zero zone zoom".split(" ")
);
function letterKey(word) {
  return (word.match(/\p{L}/gu) ?? []).join("").toLowerCase();
}
function isAllUpper(word) {
  const letters = word.match(/\p{L}/gu) ?? [];
  return letters.length > 0 && letters.every((c) => c === c.toUpperCase() && c !== c.toLowerCase());
}
function titleCaseWord(word) {
  return word.replace(/[^\-/–—]+/g, (part) => {
    const key = letterKey(part);
    if (isAllUpper(part) && key.length <= 4 && !NOT_ACRONYM_WORDS.has(key)) return part;
    let seen = false;
    return part.replace(/\p{L}/gu, (ch) => {
      if (seen) return ch.toLowerCase();
      seen = true;
      return ch.toUpperCase();
    });
  });
}
function normalizeShoutingTitle(title) {
  const s = (title ?? "").trim();
  if (s.length <= 12) return s;
  const letters = s.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return s;
  const upper = letters.filter((c) => c === c.toUpperCase() && c !== c.toLowerCase()).length;
  if (upper / letters.length <= 0.9) return s;
  let forceCap = true;
  return s.split(/(\s+)/).map((token) => {
    if (token === "" || /^\s+$/.test(token)) return token;
    const cap = forceCap;
    forceCap = /[:：]$/.test(token);
    const out = titleCaseWord(token);
    return cap ? out.replace(/\p{L}/u, (c) => c.toUpperCase()) : out;
  }).join("");
}
var ARXIV_ID_RE = /arXiv\s*:\s*(\d{4}\.\d{4,5}(?:v\d+)?)/i;
function sniffArxivId(text) {
  const m = ARXIV_ID_RE.exec(text ?? "");
  return m ? m[1] : null;
}
function normalizeMetadata(raw, options) {
  const obj = raw !== null && typeof raw === "object" ? raw : {};
  const title = normalizeShoutingTitle(
    collapse(asText(obj.title)) || collapse(options.fallbackTitle)
  );
  const hint = cleanArxivId(options.arxivIdHint ?? "");
  const arxivId = hint !== "" ? hint : cleanArxivId(obj.arxiv_id);
  const doi = cleanDoi(obj.doi);
  let source = asText(obj.source);
  if (source === "") {
    if (arxivId !== "") source = `https://arxiv.org/abs/${arxivIdWithoutVersion(arxivId)}`;
    else if (doi !== "") source = `https://doi.org/${doi}`;
  }
  return {
    title,
    authors: asTextList(obj.authors),
    year: asYear(obj.year),
    abstract: typeof obj.abstract === "string" ? obj.abstract.trim() : "",
    abstract_zh: typeof obj.abstract_zh === "string" ? obj.abstract_zh.trim() : "",
    arxiv_id: arxivId,
    doi,
    source,
    confidence: asConfidence(obj.confidence)
  };
}
function fallbackMetadata(fallbackTitle, arxivIdHint) {
  return normalizeMetadata({}, { fallbackTitle, arxivIdHint });
}
var BUILTIN_TEMPLATE = `---
title:
short_title:
authors:
year:
venue:
doi:
arxiv_id:
source:
pdf:
added:
group:
series:
tags:
  - \u8BBA\u6587
---

## \u6458\u8981
`;
function stripTemplateHint(template) {
  const text = (template ?? "").replace(/\r\n/g, "\n");
  const cleaned = text.replace(/^>[ \t]?\[!\w+\][^\n]*(?:\n>[^\n]*)*\n?/gm, "");
  return cleaned.replace(/\n{3,}/g, "\n\n");
}
function normalizeAbstract(raw) {
  return (raw ?? "").replace(/\r\n/g, "\n").split(/\n+/).map((line) => line.trim()).filter((line) => line !== "").join("\n\n");
}
var ABSTRACT_QUOTE_TITLE = "\u82F1\u6587\u539F\u6587";
function toQuoteBlock(text) {
  const body = normalizeAbstract(text);
  if (body === "") return "";
  return body.split("\n\n").map((para) => `> ${para}`).join("\n>\n");
}
function buildAbstractSection(abstract, abstractZh = "") {
  const en = normalizeAbstract(abstract);
  const zh = normalizeAbstract(abstractZh);
  if (zh === "") return en;
  if (en === "") return zh;
  return `${zh}

> [!quote]- ${ABSTRACT_QUOTE_TITLE}
${toQuoteBlock(en)}`;
}
function withAbstract(noteText, abstract, abstractZh = "") {
  const body = buildAbstractSection(abstract, abstractZh);
  if (body === "") return noteText;
  return upsertOrderedSection(noteText, "\u6458\u8981", body, "replace");
}
function buildNotePlan(input) {
  const meta = input.meta;
  const title = collapse(meta.title);
  const safeName = safeTitle(title);
  const notesFolder = trimSlashes(input.notesFolder);
  const pdfPath = trimSlashes(input.pdfPath);
  const frontmatter = {};
  if (title !== "") frontmatter.title = title;
  if (meta.authors.length > 0) frontmatter.authors = meta.authors;
  if (meta.year !== null) frontmatter.year = meta.year;
  if (meta.doi !== "") frontmatter.doi = meta.doi;
  if (meta.arxiv_id !== "") frontmatter.arxiv_id = meta.arxiv_id;
  if (meta.source !== "") frontmatter.source = meta.source;
  frontmatter.pdf = pdfPath;
  frontmatter.added = input.today;
  frontmatter.tags = ["\u8BBA\u6587"];
  const template = stripTemplateHint(
    input.template && input.template.trim() !== "" ? input.template : BUILTIN_TEMPLATE
  );
  return {
    title,
    safeName,
    notePath: `${notesFolder}/${safeName}.md`,
    pdfPath,
    frontmatter,
    noteText: withAbstract(template, meta.abstract, meta.abstract_zh)
  };
}
function trimSlashes(p) {
  return (p ?? "").replace(/^\/+/, "").replace(/\/+$/, "");
}
function todayStamp(now = /* @__PURE__ */ new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
function pdfHasNote(pdfPath, notes) {
  const target = trimSlashes(pdfPath);
  const base = target.split("/").pop() ?? target;
  const stem = safeTitle(base.replace(/\.pdf$/i, ""));
  for (const note of notes) {
    if (note.pdfPath !== null && trimSlashes(note.pdfPath) === target) return true;
    if (stem !== "" && note.basename === stem) return true;
  }
  return false;
}
function pdfsMissingNotes(pdfPaths, notes) {
  return pdfPaths.filter((p) => !pdfHasNote(p, notes));
}

// src/core/material.ts
var TEXT_FILE = "\u6B63\u6587.txt";
var FIGURES_FILE = "\u56FE\u8868.json";
var LAST_INSTRUCTIONS_FILE = "\u6700\u8FD1\u4E00\u6B21\u6307\u4EE4.txt";
var REFERENCES_MARKER = "=== \u53C2\u8003\u6587\u732E\uFF08\u539F\u6587\uFF0C\u4E0D\u7FFB\u8BD1\uFF09 ===";
function trimSlashes2(p) {
  return (p ?? "").replace(/^\/+/, "").replace(/\/+$/, "");
}
function materialFolder(materialsRoot, safeName) {
  return `${trimSlashes2(materialsRoot)}/${safeName}`;
}
function materialPaths(materialsRoot, safeName) {
  const folder = materialFolder(materialsRoot, safeName);
  return {
    folder,
    pdf: `${folder}/${safeName}.pdf`,
    text: `${folder}/${TEXT_FILE}`,
    figures: `${folder}/${FIGURES_FILE}`
  };
}
function figureFileName(n) {
  return `fig-${n}.png`;
}
function materialFolderFromPdfPath(pdfPath) {
  const clean = trimSlashes2(pdfPath);
  const idx = clean.lastIndexOf("/");
  if (idx < 0) return null;
  return clean.slice(0, idx);
}
function buildMaterial(doc, figures, options) {
  const source = buildTranslationSource(doc, figures, { pageMarkers: true });
  const entries = source.figures.map((p) => ({
    n: p.n,
    file: figureFileName(p.n),
    page: p.figure.page,
    kind: p.figure.kind,
    label: p.figure.label ?? "",
    caption: (p.figure.caption ?? "").trim(),
    bbox: { ...p.figure.bbox },
    review: p.figure.review ?? "unreviewed"
  }));
  const refs = source.references.trim();
  const text = refs === "" ? `${source.text}
` : `${source.text}

${REFERENCES_MARKER}

${refs}
`;
  return {
    text,
    figures: {
      generatedAt: (options.now ?? /* @__PURE__ */ new Date()).toISOString(),
      scale: options.scale,
      figures: entries
    },
    toRender: source.figures.map((p) => ({ n: p.n, figure: p.figure })),
    paragraphCount: source.paragraphCount,
    droppedFigures: source.droppedFigures
  };
}

// src/features/material.ts
var import_obsidian4 = require("obsidian");

// src/core/figure-review.ts
var FIGURE_OVERRIDES_FILE = "\u56FE\u8868\u6821\u6B63.json";
async function pdfFingerprint(bytes) {
  const hash = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
function parseFigureOverrides(text, sha256, doc) {
  const data = JSON.parse(text);
  if (data.version !== 1 || data.pdfSha256 !== sha256 || typeof data.reviewedAt !== "string" || !Number.isFinite(Date.parse(data.reviewedAt)) || !Array.isArray(data.figures)) {
    throw new Error("\u56FE\u8868\u6821\u6B63\u8BB0\u5F55\u65E0\u6548\u6216 PDF \u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9010\u56FE\u6838\u5BF9\u540E\u66F4\u65B0\u6821\u6B63\u8BB0\u5F55\u3002");
  }
  const identities = /* @__PURE__ */ new Set();
  return data.figures.map((f) => {
    const page = doc.pages.find((p) => p.index === f.page);
    const b = f.bbox;
    const key = `${f.kind}:${f.label}`;
    if (!Number.isInteger(f.page) || !page || !b || ![b.x0, b.y0, b.x1, b.y1].every(Number.isFinite) || b.x0 < 0 || b.y0 < 0 || b.x1 > page.width || b.y1 > page.height || b.x1 <= b.x0 || b.y1 <= b.y0 || !["figure", "table"].includes(f.kind) || typeof f.label !== "string" || !f.label.trim() || typeof f.caption !== "string" || !f.caption.trim() || identities.has(key)) {
      throw new Error(`\u56FE\u8868\u6821\u6B63\u533A\u57DF\u65E0\u6548\u6216\u7F16\u53F7\u91CD\u590D\uFF1A${key}`);
    }
    identities.add(key);
    return { ...f, review: "verified" };
  });
}

// src/features/material.ts
async function extractMaterial(plugin, pdf, folder, ctx) {
  const progress = (t) => ctx?.progress(t);
  const adapter = plugin.app.vault.adapter;
  const scale = plugin.settings.imageScale;
  const cleanFolder = (0, import_obsidian4.normalizePath)(folder);
  await plugin.notes.ensureFolder(cleanFolder);
  progress("\u8BFB\u53D6 PDF\u2026");
  const bytes = await plugin.app.vault.readBinary(pdf);
  progress("\u62BD\u53D6\u6B63\u6587\u2026");
  const doc = await extractPdf(bytes);
  progress("\u68C0\u6D4B\u56FE\u8868\u2026");
  const overridePath = `${cleanFolder}/${FIGURE_OVERRIDES_FILE}`;
  const figures = await adapter.exists(overridePath) ? parseFigureOverrides(await adapter.read(overridePath), await pdfFingerprint(bytes), doc) : detectFigures(doc, await extractGraphics(bytes));
  const material = buildMaterial(doc, figures, { scale });
  const failed = [];
  let i = 0;
  for (const item of material.toRender) {
    if (ctx?.signal.aborted) throw new Error("\u5DF2\u53D6\u6D88");
    i++;
    progress(`\u622A\u56FE ${i}/${material.toRender.length}\u2026`);
    try {
      const png = await renderRegion(bytes, item.figure.page, item.figure.bbox, scale);
      if (png.byteLength === 0) throw new Error("\u7A7A\u56FE");
      await adapter.writeBinary(`${cleanFolder}/${figureFileName(item.n)}`, png, { mtime: Date.now() - 5e3 });
    } catch (e) {
      failed.push(item.n);
      logWarn("material", "\u622A\u56FE\u5931\u8D25", { folder: cleanFolder, n: item.n, page: item.figure.page, error: String(e) });
    }
  }
  for (const entry of material.figures.figures) {
    entry.renderStatus = failed.includes(entry.n) ? "failed" : "ready";
  }
  if (failed.length) throw new Error(`\u56FE\u8868 ${failed.join("\u3001")} \u622A\u56FE\u5931\u8D25\uFF0C\u6B63\u6587\u548C\u6E05\u5355\u672A\u53D1\u5E03\u3002\u8BF7\u91CD\u8BD5\u3002`);
  progress("\u5199\u5165\u6B63\u6587\u4E0E\u56FE\u8868\u6E05\u5355\u2026");
  await adapter.write(`${cleanFolder}/${TEXT_FILE}`, material.text);
  await adapter.write(`${cleanFolder}/${FIGURES_FILE}`, JSON.stringify(material.figures, null, 2) + "\n");
  const stats = {
    pages: doc.pageCount,
    paragraphs: material.paragraphCount,
    figures: material.toRender.length - failed.length,
    failed,
    droppedFigures: material.droppedFigures
  };
  logInfo("material", "\u8D44\u6599\u5DF2\u62BD\u53D6", { folder: cleanFolder, ...stats });
  return stats;
}
function runReextractForFile(plugin, note) {
  const paper = plugin.notes.paperFromNote(note);
  if (!paper || !paper.pdf) {
    new import_obsidian4.Notice(`\u300C${note.basename}\u300D\u7684 frontmatter \u91CC\u6CA1\u6709\u53EF\u7528\u7684 pdf \u8DEF\u5F84\u3002`);
    return;
  }
  const pdf = paper.pdf;
  const folder = materialFolderFromPdfPath(pdf.path) ?? materialPaths(plugin.settings.materialsFolder, safeTitle(paper.title)).folder;
  plugin.jobs.enqueue([
    {
      key: `material:${note.path}`,
      title: `\u62BD\u53D6\u8D44\u6599 ${paper.title}`,
      run: async (ctx) => {
        const stats = await extractMaterial(plugin, pdf, folder, ctx);
        const tail = stats.failed.length > 0 ? `\uFF0C${stats.failed.length} \u5F20\u622A\u56FE\u5931\u8D25` : "";
        new import_obsidian4.Notice(`\u8D44\u6599\u5DF2\u66F4\u65B0\uFF1A${stats.pages} \u9875\uFF0C${stats.figures} \u4E2A\u56FE\u8868${tail}\u3002\u81EA\u52A8\u68C0\u6D4B\u7684\u56FE\u7247\u4ECD\u9700\u5BF9\u7167 PDF \u6838\u5BF9\u3002`, 8e3);
      }
    }
  ]);
}
function registerMaterial(plugin) {
  plugin.addCommand({
    id: "reextract-material",
    name: "\u91CD\u65B0\u62BD\u53D6\u5F53\u524D\u8BBA\u6587\u7684\u8D44\u6599",
    callback: () => {
      const paper = plugin.notes.findPaperForActiveFile();
      if (!paper) {
        new import_obsidian4.Notice("\u5F53\u524D\u6587\u4EF6\u4E0D\u662F\u8BBA\u6587\u7B14\u8BB0\u6216\u8D44\u6599\u91CC\u7684 PDF\u3002");
        return;
      }
      runReextractForFile(plugin, paper.note);
    }
  });
}

// src/features/import.ts
var MAX_TEXT_CHARS = 8e3;
function sourceName(source) {
  if (source.kind === "vault") return source.file.name;
  const idx = Math.max(source.path.lastIndexOf("/"), source.path.lastIndexOf("\\"));
  return idx >= 0 ? source.path.slice(idx + 1) : source.path;
}
function sourceKey(source) {
  return source.kind === "vault" ? source.file.path : source.path;
}
async function readTemplate(plugin) {
  try {
    const file = plugin.app.vault.getAbstractFileByPath((0, import_obsidian5.normalizePath)(plugin.settings.templatePath));
    if (file instanceof import_obsidian5.TFile) {
      const raw = await plugin.app.vault.cachedRead(file);
      if (raw.trim() !== "") return raw;
    }
  } catch (e) {
    console.warn("[paper-desk] \u6A21\u677F\u8BFB\u53D6\u5931\u8D25\uFF0C\u6539\u7528\u5185\u7F6E\u6A21\u677F", e);
  }
  return BUILTIN_TEMPLATE;
}
async function readSourceBytes(plugin, source) {
  if (source.kind === "vault") return plugin.app.vault.readBinary(source.file);
  const { fs } = requireDesktop();
  const buf = fs.readFileSync(source.path);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}
async function importOnePdf(plugin, source, ctx) {
  const fileName = sourceName(source);
  const fallbackTitle = fileName.replace(/\.pdf$/i, "");
  const safeName = safeTitle(fallbackTitle);
  const paths = materialPaths(plugin.settings.materialsFolder, safeName);
  ctx.progress("\u8BFB\u53D6 PDF\u2026");
  const bytes = await readSourceBytes(plugin, source);
  ctx.progress("\u62BD\u53D6\u524D\u4E24\u9875\u6587\u672C\u2026");
  const head = await extractPdf(bytes, { pages: [1, 2] });
  const headText = toPlainText(head, { maxChars: MAX_TEXT_CHARS });
  const meta = fallbackMetadata(fallbackTitle, sniffArxivId(headText));
  ctx.progress("\u590D\u5236 PDF\u2026");
  await plugin.notes.ensureFolder(paths.folder);
  const pdfPath = (0, import_obsidian5.normalizePath)(paths.pdf);
  let pdfFile = plugin.app.vault.getAbstractFileByPath(pdfPath);
  if (pdfFile instanceof import_obsidian5.TFile) {
    if (source.kind === "external") ctx.progress("\u8D44\u6599\u6587\u4EF6\u5939\u91CC\u5DF2\u6709\u540C\u540D PDF\uFF0C\u590D\u7528\u2026");
  } else if (source.kind === "vault" && source.file.path !== pdfPath) {
    await plugin.app.fileManager.renameFile(source.file, pdfPath);
    pdfFile = plugin.app.vault.getAbstractFileByPath(pdfPath);
  } else if (source.kind === "external") {
    pdfFile = await plugin.app.vault.createBinary(pdfPath, bytes);
  } else {
    pdfFile = source.file;
  }
  if (!(pdfFile instanceof import_obsidian5.TFile)) throw new Error(`PDF \u6CA1\u6709\u843D\u5230 ${pdfPath}`);
  ctx.progress("\u5199\u7B14\u8BB0\u2026");
  const plan = buildNotePlan({
    meta,
    today: todayStamp(),
    notesFolder: plugin.settings.notesFolder,
    pdfPath,
    template: await readTemplate(plugin)
  });
  const { file, created } = await plugin.notes.createNoteFromTemplate(plan.title, plan.frontmatter, plan.noteText);
  logInfo("import", created ? "\u5DF2\u5EFA\u7B14\u8BB0" : "\u7B14\u8BB0\u5DF2\u5B58\u5728\uFF0C\u53EA\u8865\u7A7A\u5B57\u6BB5", { pdf: pdfPath, note: file.path, title: plan.title });
  if (!created) new import_obsidian5.Notice(`\u5DF2\u6709\u7B14\u8BB0\u300C${plan.safeName}\u300D\uFF0C\u53EA\u8865\u4E86\u7A7A\u5B57\u6BB5\uFF0C\u6B63\u6587\u6CA1\u52A8\u3002`, 8e3);
  const stats = await extractMaterial(plugin, pdfFile, paths.folder, ctx);
  const tail = stats.failed.length > 0 ? `\uFF0C${stats.failed.length} \u5F20\u622A\u56FE\u5931\u8D25\uFF08\u8BE6\u60C5\u89C1\u65E5\u5FD7\uFF09` : "";
  new import_obsidian5.Notice(`\u5DF2\u5BFC\u5165\u300C${plan.safeName}\u300D\uFF1A${stats.pages} \u9875\uFF0C${stats.figures} \u4E2A\u56FE\u8868${tail}\u3002\u6807\u9898\u4E0E\u6458\u8981\u8BF7\u7528\u300C\u751F\u6210\u5904\u7406\u6307\u4EE4\u300D\u4EA4\u7ED9 Claude\u3002`, 1e4);
  return file;
}
function enqueueImports(plugin, sources) {
  if (sources.length === 0) return 0;
  return plugin.jobs.enqueue(
    sources.map((source) => ({
      key: `import:${sourceKey(source)}`,
      title: sourceName(source),
      run: async (ctx) => {
        await importOnePdf(plugin, source, ctx);
      }
    }))
  );
}
async function pickAndEnqueue(plugin) {
  const dialog = electronDialog();
  if (!dialog) {
    logError("import", "\u62FF\u4E0D\u5230 Electron dialog", new Error("electronDialog() \u8FD4\u56DE null"));
    new import_obsidian5.Notice(
      withLogHint("\u6253\u4E0D\u5F00\u7CFB\u7EDF\u6587\u4EF6\u9009\u62E9\u5668\uFF08\u62FF\u4E0D\u5230 Electron dialog\uFF09\u3002\u53EF\u4EE5\u5148\u628A PDF \u653E\u8FDB\u8D44\u6599\u6587\u4EF6\u5939\u7684\u5B50\u6587\u4EF6\u5939\uFF0C\u518D\u8FD0\u884C\u300C\u626B\u63CF\u8D44\u6599\u6587\u4EF6\u5939\u8865\u5EFA\u7B14\u8BB0\u300D\u3002"),
      12e3
    );
    return;
  }
  logInfo("import", "\u6253\u5F00\u6587\u4EF6\u9009\u62E9\u5668", { via: dialog.via });
  let picked;
  try {
    picked = await dialog.showOpenDialog({
      title: "\u9009\u62E9\u8981\u5BFC\u5165\u7684\u8BBA\u6587 PDF",
      buttonLabel: "\u5BFC\u5165",
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "PDF", extensions: ["pdf"] }]
    });
  } catch (e) {
    logError("import", "\u6253\u5F00\u6587\u4EF6\u9009\u62E9\u5668\u5931\u8D25", e, { via: dialog.via });
    new import_obsidian5.Notice(withLogHint(`\u6253\u5F00\u6587\u4EF6\u9009\u62E9\u5668\u5931\u8D25\uFF1A${e instanceof Error ? e.message : String(e)}`), 12e3);
    return;
  }
  logInfo("import", "\u6587\u4EF6\u9009\u62E9\u5668\u8FD4\u56DE", { canceled: picked.canceled, count: picked.filePaths.length });
  if (picked.canceled || picked.filePaths.length === 0) return;
  const pdfs = picked.filePaths.filter((p) => /\.pdf$/i.test(p));
  if (pdfs.length === 0) {
    new import_obsidian5.Notice("\u6CA1\u6709\u9009\u5230 PDF \u6587\u4EF6\u3002");
    return;
  }
  enqueueImports(
    plugin,
    pdfs.map((path) => ({ kind: "external", path }))
  );
}
function registerImport(plugin) {
  plugin.addCommand({
    id: "import-pdf",
    name: "\u5BFC\u5165\u8BBA\u6587 PDF",
    callback: () => {
      void pickAndEnqueue(plugin);
    }
  });
}

// src/features/scan.ts
var import_obsidian6 = require("obsidian");
function listPdfs(plugin) {
  const prefix = (0, import_obsidian6.normalizePath)(plugin.settings.materialsFolder) + "/";
  return plugin.app.vault.getFiles().filter((f) => f.extension.toLowerCase() === "pdf" && f.path.startsWith(prefix)).sort((a, b) => a.path.localeCompare(b.path));
}
function noteIndex(plugin) {
  return plugin.notes.listPaperNotes().map((note) => {
    const fm = plugin.notes.getFrontmatter(note);
    const pdf = typeof fm.pdf === "string" && fm.pdf !== "" ? fm.pdf : null;
    return { basename: note.basename, pdfPath: pdf };
  });
}
function runScan(plugin) {
  const pdfs = listPdfs(plugin);
  if (pdfs.length === 0) {
    new import_obsidian6.Notice(`\u300C${plugin.settings.materialsFolder}\u300D\u91CC\u6CA1\u6709 PDF\u3002`);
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
    new import_obsidian6.Notice(`${pdfs.length} \u4E2A PDF \u90FD\u5DF2\u7ECF\u6709\u5BF9\u5E94\u7B14\u8BB0\u4E86\u3002`);
    return;
  }
  new import_obsidian6.Notice(`\u53D1\u73B0 ${targets.length} \u4E2A\u6CA1\u6709\u7B14\u8BB0\u7684 PDF\uFF0C\u5F00\u59CB\u8865\u5EFA\u3002`);
  enqueueImports(
    plugin,
    targets.map((file) => ({ kind: "vault", file }))
  );
}
function registerScan(plugin) {
  plugin.addCommand({
    id: "scan-pdf-folder",
    name: "\u626B\u63CF\u8D44\u6599\u6587\u4EF6\u5939\u8865\u5EFA\u7B14\u8BB0",
    callback: () => {
      runScan(plugin);
    }
  });
}

// src/features/manager.ts
var import_obsidian14 = require("obsidian");

// src/views/manager-view.ts
var import_obsidian12 = require("obsidian");

// src/core/manager-model.ts
var TRANSLATION_SUFFIX = " \u4E2D\u6587\u7FFB\u8BD1";
var TRANSLATION_HEADING = "\u4E2D\u6587\u8BD1\u6587";
var SUMMARY_HEADING = "\u7AE0\u8282\u6982\u62EC";
var EXPLAIN_HEADING = "\u8BB2\u89E3";
var QA_HEADING = "\u95EE\u7B54";
var THREAD_FIELD = "codex_thread";
var GROUP_FIELD = "group";
var SHORT_TITLE_FIELD = "short_title";
var SERIES_FIELD = "series";
function normalizeShortTitle(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}
var DEFAULT_SORT = { key: "added", dir: "desc" };
var DESC_FIRST = /* @__PURE__ */ new Set(["added", "year"]);
function asText2(value) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return "";
}
function asYear2(value) {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "string") {
    const m = /\d{3,4}/.exec(value);
    if (m) return Number(m[0]);
  }
  if (value instanceof Date) return value.getUTCFullYear();
  return null;
}
function normalizeAuthors(value) {
  const out = [];
  const push = (raw) => {
    const text = asText2(raw);
    if (text === "") return;
    for (const part of text.split(/[、,;；]|\band\b/i)) {
      const one = part.trim();
      if (one !== "") out.push(one);
    }
  };
  if (Array.isArray(value)) for (const item of value) push(item);
  else push(value);
  return out;
}
function abbreviateAuthors(authors) {
  if (authors.length === 0) return "";
  if (authors.length === 1) return authors[0];
  return `${authors[0]} \u7B49 ${authors.length} \u4EBA`;
}
function hasHeading(headings, name) {
  return headings.some((h) => typeof h.heading === "string" && h.heading.trim() === name);
}
function detectBadges(input) {
  const headings = input.headings ?? [];
  const inNote = hasHeading(headings, TRANSLATION_HEADING);
  const legacy = input.hasLegacyTranslation === true;
  const thread = asText2(input.frontmatter?.[THREAD_FIELD]);
  return {
    translated: inNote || legacy,
    summarized: hasHeading(headings, SUMMARY_HEADING),
    explained: hasHeading(headings, EXPLAIN_HEADING),
    qa: hasHeading(headings, QA_HEADING) || thread !== "",
    legacyTranslation: !inNote && legacy
  };
}
function isTranslationNote(basename) {
  return basename.endsWith(TRANSLATION_SUFFIX);
}
function legacyTranslationName(basename) {
  return `${basename}${TRANSLATION_SUFFIX}`;
}
function buildRow(input) {
  const fm = input.frontmatter ?? {};
  const title = asText2(fm.title) || input.basename;
  const shortTitle = normalizeShortTitle(fm[SHORT_TITLE_FIELD]);
  const authors = normalizeAuthors(fm.authors);
  const venue = asText2(fm.venue);
  const pdf = asText2(fm.pdf);
  return {
    path: input.path,
    basename: input.basename,
    title,
    shortTitle,
    displayTitle: shortTitle || title,
    authors,
    authorLabel: abbreviateAuthors(authors),
    year: asYear2(fm.year),
    venue,
    added: asText2(fm.added),
    pdfPath: pdf === "" ? null : pdf,
    group: asText2(fm[GROUP_FIELD]),
    series: asText2(fm[SERIES_FIELD]),
    badges: detectBadges(input),
    search: [shortTitle, title, ...authors, venue].join(" ").toLowerCase()
  };
}
function buildRows(inputs) {
  return inputs.filter((i) => !isTranslationNote(i.basename)).map(buildRow);
}
function matchesQuery(row, query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter((t) => t !== "");
  if (terms.length === 0) return true;
  return terms.every((t) => row.search.includes(t));
}
function filterRows(rows, options = {}) {
  const query = options.query ?? "";
  const group = options.group ?? null;
  return rows.filter((row) => {
    if (group !== null && row.group !== group) return false;
    return matchesQuery(row, query);
  });
}
function countByGroup(rows) {
  const counts = { "": 0 };
  for (const row of rows) counts[row.group] = (counts[row.group] ?? 0) + 1;
  return counts;
}
function mergeGroups(stored, rows) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const raw of stored) {
    const name = raw.trim();
    if (name !== "" && !seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  const discovered = [...new Set(rows.map((r) => r.group).filter((g) => g !== "" && !seen.has(g)))];
  discovered.sort((a, b) => a.localeCompare(b, "zh"));
  return out.concat(discovered);
}
function isBlank(row, key) {
  switch (key) {
    case "year":
      return row.year === null;
    case "authors":
      return row.authors.length === 0;
    case "title":
      return row.displayTitle === "";
    default:
      return row[key] === "";
  }
}
function compareBy(a, b, key) {
  switch (key) {
    case "title":
      return a.displayTitle.localeCompare(b.displayTitle, "zh", { numeric: true });
    case "year":
      return (a.year ?? 0) - (b.year ?? 0);
    case "authors":
      return (a.authors[0] ?? "").localeCompare(b.authors[0] ?? "", "zh");
    case "added":
      return a.added.localeCompare(b.added);
    // venue / group 都是字符串列，按中文序（数字按数值）比
    default:
      return a[key].localeCompare(b[key], "zh", { numeric: true });
  }
}
function sortRows(rows, sort) {
  const sign = sort.dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const blankA = isBlank(a, sort.key);
    const blankB = isBlank(b, sort.key);
    if (blankA !== blankB) return blankA ? 1 : -1;
    if (!blankA) {
      const primary = compareBy(a, b, sort.key);
      if (primary !== 0) return primary * sign;
    }
    const byPath = a.path.localeCompare(b.path, "zh", { numeric: true });
    const byTitle = a.title.localeCompare(b.title, "zh", { numeric: true });
    if (sort.key === "title") return byTitle !== 0 ? byTitle : byPath;
    return byPath !== 0 ? byPath : byTitle;
  });
}
function nextSortState(current, key) {
  if (current.key !== key) return { key, dir: DESC_FIRST.has(key) ? "desc" : "asc" };
  return { key, dir: current.dir === "asc" ? "desc" : "asc" };
}
var CN_DIGITS = { \u96F6: 0, \u4E00: 1, \u4E8C: 2, \u4E24: 2, \u4E09: 3, \u56DB: 4, \u4E94: 5, \u516D: 6, \u4E03: 7, \u516B: 8, \u4E5D: 9 };
function leadingCnNumber(name) {
  const m = /^([零一二两三四五六七八九十]+)(?=[、．.：:\s]|$)/u.exec(name.trim());
  if (!m) return null;
  const s = m[1];
  if (s === "\u5341") return 10;
  const i = s.indexOf("\u5341");
  if (i < 0) {
    if (s.length !== 1) return null;
    return CN_DIGITS[s] ?? null;
  }
  const tens = i === 0 ? 1 : CN_DIGITS[s.slice(0, i)];
  const ones = i === s.length - 1 ? 0 : CN_DIGITS[s.slice(i + 1)];
  if (tens === void 0 || ones === void 0) return null;
  return tens * 10 + ones;
}
function compareSeriesNames(a, b) {
  const na = leadingCnNumber(a);
  const nb = leadingCnNumber(b);
  if (na !== null && nb !== null && na !== nb) return na - nb;
  if (na !== null && nb === null) return -1;
  if (na === null && nb !== null) return 1;
  return a.localeCompare(b, "zh", { numeric: true });
}
function mergeSeries(stored, rowsInGroup) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const raw of stored) {
    const name = raw.trim();
    if (name !== "" && !seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  const discovered = [...new Set(rowsInGroup.map((r) => r.series).filter((s) => s !== "" && !seen.has(s)))];
  discovered.sort(compareSeriesNames);
  return out.concat(discovered);
}
function sectionRows(rows, order) {
  if (!rows.some((r) => r.series !== "")) return null;
  const byName = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const list = byName.get(r.series);
    if (list) list.push(r);
    else byName.set(r.series, [r]);
  }
  const out = [];
  for (const name of order) {
    const list = byName.get(name);
    if (list) {
      out.push({ name, rows: list });
      byName.delete(name);
    }
  }
  for (const name of [...byName.keys()].filter((n) => n !== "").sort(compareSeriesNames)) {
    out.push({ name, rows: byName.get(name) });
  }
  const rest = byName.get("");
  if (rest) out.push({ name: "", rows: rest });
  return out;
}
function formatElapsed(ms) {
  const total = Math.max(0, Math.round(ms / 1e3));
  if (total < 60) return `${total} \u79D2`;
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min} \u5206 ${String(sec).padStart(2, "0")} \u79D2`;
}

// src/modals/group-name.ts
var import_obsidian7 = require("obsidian");
var GroupNameModal = class extends import_obsidian7.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
    this.value = options.initial ?? "";
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("pd-group-modal");
    contentEl.createEl("h3", { text: this.options.title });
    const errorEl = contentEl.createDiv({ cls: "pd-group-modal-error" });
    errorEl.hide();
    let inputEl = null;
    new import_obsidian7.Setting(contentEl).setName(this.options.fieldLabel ?? "\u5206\u7EC4\u540D").addText((text) => {
      inputEl = text.inputEl;
      text.setValue(this.value).onChange((v) => {
        this.value = v;
        errorEl.hide();
      });
      text.inputEl.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          submit();
        }
      });
    });
    const submit = () => {
      const name = this.value.trim();
      if (name === "") {
        errorEl.setText(`${this.options.fieldLabel ?? "\u5206\u7EC4\u540D"}\u4E0D\u80FD\u4E3A\u7A7A\u3002`);
        errorEl.show();
        return;
      }
      if ((this.options.taken ?? []).includes(name)) {
        errorEl.setText(`\u5DF2\u7ECF\u6709\u4E00\u4E2A\u53EB\u300C${name}\u300D\u7684\u4E86\u3002`);
        errorEl.show();
        return;
      }
      this.close();
      this.options.onSubmit(name);
    };
    new import_obsidian7.Setting(contentEl).addButton((b) => b.setButtonText("\u53D6\u6D88").onClick(() => this.close())).addButton(
      (b) => b.setButtonText(this.options.submitLabel ?? "\u786E\u5B9A").setCta().onClick(submit)
    );
    window.setTimeout(() => {
      inputEl?.focus();
      inputEl?.select();
    }, 40);
  }
  onClose() {
    this.contentEl.empty();
  }
};
var ConfirmModal = class extends import_obsidian7.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("pd-group-modal");
    contentEl.createEl("h3", { text: this.options.title });
    contentEl.createEl("p", { text: this.options.body, cls: "pd-group-modal-body" });
    new import_obsidian7.Setting(contentEl).addButton((b) => b.setButtonText("\u53D6\u6D88").onClick(() => this.close())).addButton((b) => {
      b.setButtonText(this.options.confirmLabel ?? "\u786E\u5B9A").onClick(() => {
        this.close();
        this.options.onConfirm();
      });
      if (this.options.danger) b.setWarning();
      else b.setCta();
    });
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/modals/short-title.ts
var import_obsidian8 = require("obsidian");
var ShortTitleModal = class extends import_obsidian8.Modal {
  constructor(app, paperTitle, initial, save) {
    super(app);
    this.paperTitle = paperTitle;
    this.initial = initial;
    this.save = save;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("pd-group-modal");
    contentEl.createEl("h3", { text: "\u7F16\u8F91\u7B80\u79F0" });
    contentEl.createEl("p", { text: this.paperTitle, cls: "pd-group-modal-body" });
    const error = contentEl.createDiv({ cls: "pd-group-modal-error" });
    error.hide();
    let value = this.initial;
    let saving = false;
    let saveButton;
    const submit = async () => {
      if (saving) return;
      saving = true;
      error.hide();
      saveButton.setDisabled(true);
      try {
        await this.save(normalizeShortTitle(value));
        this.close();
      } catch (e) {
        error.setText(`\u4FDD\u5B58\u5931\u8D25\uFF1A${e instanceof Error ? e.message : String(e)}`);
        error.show();
      } finally {
        saving = false;
        saveButton.setDisabled(false);
      }
    };
    new import_obsidian8.Setting(contentEl).setName("\u7B80\u79F0").setDesc("\u7528\u4E8E\u5217\u8868\u5C55\u793A\u548C\u641C\u7D22\uFF1B\u7559\u7A7A\u6062\u590D\u663E\u793A\u8BBA\u6587\u5168\u540D\u3002").addText((text) => {
      text.setValue(value).onChange((v) => {
        value = v;
        error.hide();
      });
      text.inputEl.setAttribute("aria-label", "\u8BBA\u6587\u7B80\u79F0");
      text.inputEl.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && !ev.isComposing) {
          ev.preventDefault();
          void submit();
        }
      });
      window.setTimeout(() => {
        text.inputEl.focus();
        text.inputEl.select();
      }, 40);
    });
    const buttons = new import_obsidian8.Setting(contentEl);
    buttons.addButton((b) => b.setButtonText("\u53D6\u6D88").onClick(() => this.close()));
    buttons.addButton((b) => {
      saveButton = b;
      b.setButtonText("\u4FDD\u5B58").setCta().onClick(() => void submit());
    });
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/features/selfcheck.ts
var import_obsidian9 = require("obsidian");

// src/core/selfcheck.ts
function statusMark(status) {
  switch (status) {
    case "ok":
      return "\u2713";
    case "fail":
      return "\u2717";
    case "skip":
      return "\u2014";
    default:
      return "\u2026";
  }
}
function formatCheckLine(result) {
  const head = `${statusMark(result.status)} ${result.name}`;
  return result.detail === "" ? head : `${head}\uFF1A${result.detail}`;
}
function summarizeChecks(results) {
  const count = (s) => results.filter((r) => r.status === s).length;
  const ok = count("ok");
  const fail = count("fail");
  const skip = count("skip");
  const pending = count("pending");
  const passed = fail === 0 && pending === 0;
  const parts = [`\u901A\u8FC7 ${ok}`];
  if (fail > 0) parts.push(`\u5931\u8D25 ${fail}`);
  if (skip > 0) parts.push(`\u8DF3\u8FC7 ${skip}`);
  if (pending > 0) parts.push(`\u672A\u5B8C\u6210 ${pending}`);
  const head = pending > 0 ? "\u81EA\u68C0\u8FDB\u884C\u4E2D" : passed ? "\u2705 \u81EA\u68C0\u5168\u90E8\u901A\u8FC7" : "\u81EA\u68C0\u53D1\u73B0\u95EE\u9898";
  return { ok, fail, skip, pending, passed, text: `${head}\uFF1A${parts.join("\uFF0C")}` };
}
function previewText(text, max = 100) {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  if (flat === "") return "";
  return flat.length <= max ? flat : flat.slice(0, max) + "\u2026";
}

// src/features/selfcheck.ts
function errText(e) {
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e);
}
function buildChecks(plugin) {
  const settings = plugin.settings;
  return [
    {
      name: "\u684C\u9762\u6A21\u5757\uFF08fs / path / child_process\uFF09",
      async run() {
        const m = desktopModules();
        if (!m) return { status: "fail", detail: "\u62FF\u4E0D\u5230 Node \u5185\u7F6E\u6A21\u5757\uFF0C\u63D2\u4EF6\u53EA\u80FD\u5728\u684C\u9762\u7AEF\u8DD1\u3002" };
        return { status: "ok", detail: `Node ${process.versions.node}` };
      }
    },
    {
      name: "Electron \u6587\u4EF6\u9009\u62E9\u5668",
      async run() {
        const dialog = electronDialog();
        if (!dialog) {
          return {
            status: "fail",
            detail: "\u62FF\u4E0D\u5230 dialog\uFF08@electron/remote / electron.remote / electron.dialog \u90FD\u6CA1\u6709\uFF09\u3002"
          };
        }
        return { status: "ok", detail: `\u53EF\u7528\uFF0C\u8D70 ${dialog.via}` };
      }
    },
    {
      name: "PDF.js\uFF08loadPdfJs\uFF09",
      async run() {
        const prefix = (0, import_obsidian9.normalizePath)(settings.materialsFolder) + "/";
        const pdfs = plugin.app.vault.getFiles().filter((f) => f instanceof import_obsidian9.TFile && f.extension === "pdf" && f.path.startsWith(prefix));
        if (pdfs.length === 0) {
          const backend = await obsidianBackend();
          const version = typeof backend.lib.version === "string" ? backend.lib.version : "\u672A\u77E5\u7248\u672C";
          return { status: "ok", detail: `pdf.js ${version}\uFF1BPDF \u6587\u4EF6\u5939\u91CC\u6CA1\u6709 PDF\uFF0C\u8DF3\u8FC7\u62BD\u53D6\u3002` };
        }
        const sample = pdfs[0];
        const bytes = await plugin.app.vault.readBinary(sample);
        const doc = await extractPdf(bytes, { pages: [1] });
        const head = previewText(toPlainText(doc, { pages: [1], pageMarkers: false }), 100);
        if (head === "") {
          return { status: "fail", detail: `${sample.name} \u9996\u9875\u62BD\u4E0D\u51FA\u6587\u5B57\uFF08\u626B\u63CF\u4EF6\uFF1F\uFF09\u3002` };
        }
        return { status: "ok", detail: `${sample.name}\uFF08\u5171 ${doc.pageCount} \u9875\uFF09\u9996\u9875\uFF1A${head}` };
      }
    },
    {
      name: "\u8BBA\u6587\u7B14\u8BB0\u6A21\u677F",
      async run() {
        const path = (0, import_obsidian9.normalizePath)(settings.templatePath);
        const file = plugin.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof import_obsidian9.TFile)) {
          return { status: "fail", detail: `\u627E\u4E0D\u5230 ${path}\uFF0C\u4F1A\u9000\u56DE\u5185\u7F6E\u6A21\u677F\u3002` };
        }
        const raw = await plugin.app.vault.cachedRead(file);
        return { status: "ok", detail: `${path}\uFF08${raw.length} \u5B57\u7B26\uFF09` };
      }
    },
    {
      name: "\u76EE\u6807\u6587\u4EF6\u5939",
      async run() {
        const wanted = [settings.notesFolder, settings.materialsFolder];
        const created = [];
        const failed = [];
        for (const raw of wanted) {
          const path = (0, import_obsidian9.normalizePath)(raw);
          if (plugin.app.vault.getAbstractFileByPath(path)) continue;
          try {
            await plugin.notes.ensureFolder(path);
            if (plugin.app.vault.getAbstractFileByPath(path)) created.push(path);
            else failed.push(path);
          } catch (e) {
            failed.push(`${path}\uFF08${errText(e)}\uFF09`);
          }
        }
        if (failed.length > 0) return { status: "fail", detail: `\u5EFA\u4E0D\u51FA\u6765\uFF1A${failed.join("\u3001")}` };
        const detail = created.length > 0 ? `\u5DF2\u8865\u5EFA\uFF1A${created.join("\u3001")}` : `\u90FD\u5728\uFF1A${wanted.join("\u3001")}`;
        return { status: "ok", detail };
      }
    },
    {
      name: "\u65E5\u5FD7\u6587\u4EF6",
      async run() {
        const path = logFilePath();
        if (path === "") return { status: "fail", detail: "\u62FF\u4E0D\u5230\u65E5\u5FD7\u8DEF\u5F84\uFF08\u684C\u9762\u6A21\u5757\u4E0D\u53EF\u7528\uFF09\u3002" };
        const m = desktopModules();
        let size = 0;
        try {
          size = m ? m.fs.statSync(path).size : 0;
        } catch {
        }
        return { status: "ok", detail: `${path}\uFF08${(size / 1024).toFixed(1)} KB\uFF09` };
      }
    }
  ];
}
var SelfCheckModal = class extends import_obsidian9.Modal {
  constructor(app, plugin) {
    super(app);
    this.results = [];
    this.rows = [];
    this.summaryEl = null;
    this.closed = false;
    this.plugin = plugin;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("pd-selfcheck");
    contentEl.createEl("h3", { text: "Paper Desk \u81EA\u68C0" });
    contentEl.createEl("p", {
      text: "\u9010\u9879\u6572\u4E00\u904D\u771F\u5B9E\u8FD0\u884C\u73AF\u5883\uFF1B\u7ED3\u679C\u540C\u65F6\u5199\u8FDB\u65E5\u5FD7\u6587\u4EF6\u3002",
      cls: "pd-selfcheck-intro"
    });
    const list = contentEl.createDiv({ cls: "pd-selfcheck-list" });
    const checks = buildChecks(this.plugin);
    this.results = checks.map((c) => ({ name: c.name, status: "pending", detail: "\u8FD0\u884C\u4E2D\u2026" }));
    this.rows = this.results.map((r) => {
      const row = list.createDiv({ cls: "pd-selfcheck-row is-pending" });
      row.setText(formatCheckLine(r));
      return row;
    });
    this.summaryEl = contentEl.createDiv({ cls: "pd-selfcheck-summary" });
    this.summaryEl.setText(summarizeChecks(this.results).text);
    void this.runAll(checks);
  }
  onClose() {
    this.closed = true;
    this.contentEl.empty();
  }
  async runAll(checks) {
    logInfo("selfcheck", "\u5F00\u59CB\u81EA\u68C0", { version: this.plugin.manifest.version });
    for (let i = 0; i < checks.length; i++) {
      let outcome;
      try {
        outcome = await checks[i].run();
      } catch (e) {
        outcome = { status: "fail", detail: previewText(errText(e), 300) };
      }
      this.results[i] = { name: checks[i].name, ...outcome };
      const line = formatCheckLine(this.results[i]);
      if (outcome.status === "fail") logWarn("selfcheck", line);
      else logInfo("selfcheck", line);
      if (this.closed) continue;
      const row = this.rows[i];
      row.removeClass("is-pending");
      row.addClass(`is-${outcome.status}`);
      row.setText(line);
      this.summaryEl?.setText(summarizeChecks(this.results).text);
    }
    const summary = summarizeChecks(this.results);
    logInfo("selfcheck", summary.text, { log: logFilePath() });
    if (!this.closed) this.summaryEl?.setText(`${summary.text}\u3000\u65E5\u5FD7\uFF1A${logFilePath()}`);
    new import_obsidian9.Notice(summary.text, summary.passed ? 6e3 : 12e3);
  }
};
function openSelfCheck(plugin) {
  new SelfCheckModal(plugin.app, plugin).open();
}
function registerSelfCheck(plugin) {
  plugin.addCommand({
    id: "self-check",
    name: "Paper Desk \u81EA\u68C0",
    callback: () => {
      openSelfCheck(plugin);
    }
  });
}

// src/features/instructions.ts
var import_obsidian10 = require("obsidian");

// src/core/instructions.ts
var TASKS = [
  { id: "import", label: "\u5BFC\u5165", section: "\u5BFC\u5165", defaultOn: true, hint: "\u8865\u5143\u6570\u636E\u4E0E\u53D1\u8868\u4FE1\u606F\u3001\u5199\u4E2D\u82F1\u6458\u8981\u3001\u6539\u6210\u6B63\u9898\u540D" },
  { id: "translate", label: "\u7FFB\u8BD1", section: "\u7FFB\u8BD1", defaultOn: true, hint: "\u5199\u8FDB ## \u4E2D\u6587\u8BD1\u6587\uFF0C\u5BF9\u7167 PDF \u9010\u56FE\u6838\u5BF9\u5E76\u4FDD\u7559\u7AE0\u8282\u5C42\u7EA7" },
  { id: "explain", label: "\u8BB2\u89E3", section: "\u8BB2\u89E3", defaultOn: true, hint: "\u5199\u8FDB ## \u8BB2\u89E3" },
  { id: "summarize", label: "\u6982\u62EC", section: "\u6982\u62EC", defaultOn: false, hint: "\u5199\u8FDB ## \u7AE0\u8282\u6982\u62EC" },
  { id: "qa", label: "\u95EE\u7B54\u9996\u8F6E", section: "\u95EE\u7B54", defaultOn: false, hint: "\u53EA\u53D1\u7EA6\u5B9A\uFF0C\u4E4B\u540E\u4F60\u76F4\u63A5\u63D0\u95EE" },
  { id: "venue", label: "\u53D1\u8868\u4FE1\u606F", section: "\u53D1\u8868\u4FE1\u606F", defaultOn: false, hint: "\u53EA\u7ED9\u65E7\u7B14\u8BB0\u8865\u7A7A\u7684 venue / year / doi / source" }
];
var COMMON_SECTIONS = {
  general: "\u603B\u5219",
  batch: "\u6279\u5904\u7406\u89C4\u5219",
  acceptance: "\u9A8C\u6536\u6E05\u5355"
};
function parsePromptNote(markdown) {
  const out = /* @__PURE__ */ new Map();
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let current = null;
  let buf = [];
  let inFence = false;
  const flush = () => {
    if (current !== null) out.set(current, buf.join("\n").trim());
  };
  for (const line of lines) {
    if (/^```/.test(line)) inFence = !inFence;
    const m = !inFence ? /^##\s+(.+?)\s*$/.exec(line) : null;
    if (m) {
      flush();
      current = m[1].trim();
      buf = [];
      continue;
    }
    if (current !== null) buf.push(line);
  }
  flush();
  return out;
}
function fillPlaceholders(text, vars, today) {
  return text.replace(/〈标题〉/g, vars.title).replace(/〈笔记路径〉/g, vars.notePath).replace(/〈资料目录〉/g, vars.materialFolder).replace(/〈PDF路径〉/g, vars.pdfPath).replace(/〈正文路径〉/g, vars.textPath).replace(/〈图表清单〉/g, vars.figuresPath).replace(/〈今天〉/g, today);
}
function assembleInstructions(input) {
  const chosen = TASKS.filter((t) => input.tasks.includes(t.id));
  const missingTaskSections = chosen.filter((t) => !input.sections.has(t.section)).map((t) => t.section);
  const missingCommonSections = Object.values(COMMON_SECTIONS).filter((name) => !input.sections.has(name));
  const parts = [];
  const general = input.sections.get(COMMON_SECTIONS.general);
  if (general) parts.push(general);
  if (input.papers.length > 1) {
    const batch = input.sections.get(COMMON_SECTIONS.batch);
    if (batch) parts.push(batch);
  }
  const taskNames = chosen.map((t) => t.label).join("\u3001");
  parts.push(
    `\u672C\u6B21\u5171 ${input.papers.length} \u7BC7\u8BBA\u6587\uFF0C\u6BCF\u7BC7\u8981\u505A\u7684\u4EFB\u52A1\u6309\u987A\u5E8F\u662F\uFF1A${taskNames || "\uFF08\u672A\u9009\u4EFB\u52A1\uFF09"}\u3002` + (input.papers.length > 1 ? "\u7BC7\u4E0E\u7BC7\u4E4B\u95F4\u53EF\u4EE5\u5E76\u884C\uFF0C\u540C\u4E00\u7BC7\u5185\u6309\u987A\u5E8F\u4E32\u884C\u3002" : "")
  );
  input.papers.forEach((paper, i) => {
    const block2 = [`# \u8BBA\u6587 ${i + 1}\uFF1A${paper.title}`];
    block2.push(
      [
        `- \u7B14\u8BB0\uFF1A${paper.notePath}`,
        `- \u8D44\u6599\u76EE\u5F55\uFF1A${paper.materialFolder}`,
        `- PDF\uFF1A${paper.pdfPath}`,
        `- \u6B63\u6587\uFF1A${paper.textPath}`,
        `- \u56FE\u8868\u6E05\u5355\uFF1A${paper.figuresPath}`
      ].join("\n")
    );
    for (const task of chosen) {
      const body = input.sections.get(task.section);
      if (!body) continue;
      block2.push(`## ${task.label}

${fillPlaceholders(body, paper, input.today)}`);
    }
    parts.push(block2.join("\n\n"));
  });
  const acceptance = input.sections.get(COMMON_SECTIONS.acceptance);
  if (acceptance) parts.push(`# \u9A8C\u6536\u6E05\u5355

${acceptance}`);
  return {
    text: parts.join("\n\n---\n\n").trim() + "\n",
    missingTaskSections,
    missingCommonSections
  };
}

// src/features/instructions.ts
function paperVarsFor(plugin, note) {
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
    figuresPath: `${folder}/${FIGURES_FILE}`
  };
}
async function readPromptNote(plugin) {
  const path = (0, import_obsidian10.normalizePath)(plugin.settings.promptNotePath);
  const file = plugin.app.vault.getAbstractFileByPath(path);
  if (!(file instanceof import_obsidian10.TFile)) {
    new import_obsidian10.Notice(`\u627E\u4E0D\u5230\u63D0\u793A\u8BCD\u7B14\u8BB0\uFF1A${path}\u3002\u8BF7\u5728\u8BBE\u7F6E\u91CC\u6307\u5B9A\u3002`, 1e4);
    return null;
  }
  return parsePromptNote(await plugin.app.vault.cachedRead(file));
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    logWarn("instructions", "\u5199\u526A\u8D34\u677F\u5931\u8D25", { error: String(e) });
    return false;
  }
}
async function generateInstructions(plugin, notes, tasks) {
  if (notes.length === 0) {
    new import_obsidian10.Notice("\u5148\u52FE\u9009\u81F3\u5C11\u4E00\u7BC7\u8BBA\u6587\u3002");
    return;
  }
  const chosen = tasks ?? await pickTasks(plugin.app, plugin, notes.length);
  if (!chosen) return;
  if (chosen.length === 0) {
    new import_obsidian10.Notice("\u81F3\u5C11\u52FE\u4E00\u9879\u4EFB\u52A1\u3002");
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
    today: todayStamp()
  });
  if (result.missingTaskSections.length > 0) {
    new import_obsidian10.Notice(`\u63D0\u793A\u8BCD\u7B14\u8BB0\u91CC\u7F3A\u8FD9\u4E9B\u5C0F\u8282\uFF0C\u5BF9\u5E94\u4EFB\u52A1\u5DF2\u8DF3\u8FC7\uFF1A${result.missingTaskSections.join("\u3001")}`, 12e3);
  }
  const copied = await copyText(result.text);
  const savePath = (0, import_obsidian10.normalizePath)(`${plugin.settings.materialsFolder}/${LAST_INSTRUCTIONS_FILE}`);
  try {
    await plugin.notes.ensureFolder(plugin.settings.materialsFolder);
    await plugin.app.vault.adapter.write(savePath, result.text);
  } catch (e) {
    logWarn("instructions", "\u5199\u6700\u8FD1\u4E00\u6B21\u6307\u4EE4\u5931\u8D25", { path: savePath, error: String(e) });
  }
  logInfo("instructions", "\u5DF2\u751F\u6210\u6307\u4EE4", { papers: notes.length, tasks: chosen, chars: result.text.length, copied });
  new import_obsidian10.Notice(
    (copied ? "\u6307\u4EE4\u5DF2\u590D\u5236\u5230\u526A\u8D34\u677F" : "\u526A\u8D34\u677F\u4E0D\u53EF\u7528\uFF0C\u6307\u4EE4\u5DF2\u5B58\u5230\u6587\u4EF6") + `\uFF1A${notes.length} \u7BC7 \xD7 ${chosen.length} \u9879\u4EFB\u52A1\uFF0C${result.text.length} \u5B57\u3002\u526F\u672C\u5728 ${savePath}`,
    1e4
  );
}
function pickTasks(app, plugin, paperCount) {
  return new Promise((resolve) => {
    new TaskPickModal(app, plugin.settings.lastTasks, paperCount, resolve).open();
  });
}
var TaskPickModal = class extends import_obsidian10.Modal {
  constructor(app, initial, paperCount, done) {
    super(app);
    this.settled = false;
    this.selected = new Set(initial.length > 0 ? initial : TASKS.filter((t) => t.defaultOn).map((t) => t.id));
    this.paperCount = paperCount;
    this.done = done;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("pd-tasks-modal");
    contentEl.createEl("h3", { text: `\u751F\u6210\u5904\u7406\u6307\u4EE4\uFF08${this.paperCount} \u7BC7\uFF09` });
    contentEl.createEl("p", {
      cls: "pd-tasks-modal-hint",
      text: "\u52FE\u9009\u8981\u8BA9 Claude \u505A\u7684\u4EFB\u52A1\u3002\u5BFC\u5165\u4F1A\u6539\u6B63\u9898\u540D\uFF0C\u6240\u4EE5\u6C38\u8FDC\u6392\u7B2C\u4E00\uFF1B\u5176\u4F59\u6309\u987A\u5E8F\u6267\u884C\u3002"
    });
    for (const task of TASKS) {
      new import_obsidian10.Setting(contentEl).setName(task.label).setDesc(task.hint).addToggle(
        (t) => t.setValue(this.selected.has(task.id)).onChange((v) => {
          if (v) this.selected.add(task.id);
          else this.selected.delete(task.id);
        })
      );
    }
    new import_obsidian10.Setting(contentEl).addButton((b) => b.setButtonText("\u53D6\u6D88").onClick(() => this.close())).addButton(
      (b) => b.setButtonText("\u590D\u5236\u6307\u4EE4").setCta().onClick(() => {
        this.settled = true;
        const order = TASKS.map((t) => t.id).filter((id) => this.selected.has(id));
        this.close();
        this.done(order);
      })
    );
  }
  onClose() {
    this.contentEl.empty();
    if (!this.settled) this.done(null);
  }
};

// src/features/paper-actions.ts
var import_obsidian11 = require("obsidian");
function trashFolder(plugin) {
  return (0, import_obsidian11.normalizePath)(plugin.settings.trashFolder?.trim() || DEFAULT_SETTINGS.trashFolder);
}
function stamp() {
  const d = /* @__PURE__ */ new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
function freeTarget(plugin, folder, name, ext) {
  const base = (0, import_obsidian11.normalizePath)(`${folder}/${name}${ext}`);
  if (!plugin.app.vault.getAbstractFileByPath(base)) return base;
  return (0, import_obsidian11.normalizePath)(`${folder}/${name} ${stamp()}${ext}`);
}
async function trashPaper(plugin, note) {
  const moved = [];
  const trash = trashFolder(plugin);
  await plugin.notes.ensureFolder(trash);
  const paper = plugin.notes.paperFromNote(note);
  const folderPath = paper?.pdfPath ? materialFolderFromPdfPath(paper.pdfPath) : null;
  if (folderPath) {
    const folder = plugin.app.vault.getAbstractFileByPath((0, import_obsidian11.normalizePath)(folderPath));
    if (folder instanceof import_obsidian11.TFolder) {
      const target = freeTarget(plugin, trash, folder.name, "");
      try {
        await plugin.app.vault.rename(folder, target);
        moved.push(target);
      } catch (e) {
        logWarn("paper-actions", "\u8D44\u6599\u6587\u4EF6\u5939\u79FB\u52A8\u5931\u8D25", { from: folder.path, to: target, error: String(e) });
        new import_obsidian11.Notice(`\u8D44\u6599\u6587\u4EF6\u5939\u6CA1\u79FB\u52A8\u6210\u529F\uFF1A${folder.path}`, 8e3);
      }
    }
  }
  const noteTarget = freeTarget(plugin, trash, note.basename, ".md");
  await plugin.app.fileManager.renameFile(note, noteTarget);
  moved.push(noteTarget);
  logInfo("paper-actions", "\u8BBA\u6587\u5DF2\u79FB\u5165\u5F85\u5220\u9664", { note: note.path, moved });
  return moved;
}

// src/views/manager-view.ts
var MANAGER_VIEW_TYPE = "paper-desk-manager";
var DRAG_MIME = "application/x-paper-desk-note";
var SORT_KEYS = [
  { key: "title", label: "\u540D\u79F0" },
  { key: "venue", label: "\u53D1\u8868\u4E8E" },
  { key: "year", label: "\u5E74\u4EFD" },
  { key: "group", label: "\u5206\u7EC4" },
  { key: "added", label: "\u52A0\u5165\u65E5\u671F" }
];
var ARTS = [
  { field: "translated", name: "\u8BD1\u6587" },
  { field: "summarized", name: "\u6982\u62EC" },
  { field: "explained", name: "\u8BB2\u89E3" },
  { field: "qa", name: "\u95EE\u7B54" }
];
function artsSummary(badges) {
  const have = ARTS.filter((a) => badges[a.field]).map((a) => a.name);
  const lack = ARTS.filter((a) => !badges[a.field]).map((a) => a.name);
  const parts = [];
  if (have.length > 0) parts.push(`\u5DF2\u6709${have.join("\u3001")}`);
  if (lack.length > 0) parts.push(`\u6682\u65E0${lack.join("\u3001")}`);
  return parts.join("\uFF1B");
}
var ManagerView = class extends import_obsidian12.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.rows = [];
    this.query = "";
    /** null = 全部，"" = 未分组，其他 = 该分组 */
    this.group = null;
    this.sort = { ...DEFAULT_SORT };
    /** 标签行放不下时的「更多」钮（0.21.0），收进去的分组在它的菜单里 */
    this.tabsMoreBtn = null;
    /** 收进「更多」里的分组名 */
    this.overflowGroups = [];
    /** 折叠起来的系列节，键是 `分组\u0000系列`；随工作区布局保存 */
    this.collapsed = /* @__PURE__ */ new Set();
    /** 最近一次画出来的分节（null = 平铺），页眉统计用 */
    this.lastSections = null;
    this.selbarSeriesBtn = null;
    /** 页眉（只读模式不画：宿主顶栏已有标题，设置钮走 addAction）。
        **不能叫 `titleEl`**（0.14.3）：核心 ItemView 自己有 `titleEl`，同名字段会把它覆盖掉，onOpen 永远不被调。 */
    this.heroTitleEl = null;
    this.heroSubEl = null;
    this.searchBtn = null;
    /** 勾选的论文（笔记路径）；「生成处理指令」「移到分组」按它取论文 */
    this.selected = /* @__PURE__ */ new Set();
    /** 选择模式（0.18.0）：行首勾选圈 + 底部动作条；退出时清空勾选 */
    this.selecting = false;
    this.selbarCountEl = null;
    this.selbarGenBtn = null;
    this.selbarMoveBtn = null;
    /** 只读模式（0.11.0）：手机端没有 Electron 与 node，只留浏览、打开笔记 / PDF、分组。 */
    this.readOnly = import_obsidian12.Platform.isMobile;
    /** 触屏（0.12.0）：只改尺寸与字号，形制与桌面同一份。类名必须带前缀。 */
    this.phone = import_obsidian12.Platform.isPhone;
    this.tablet = import_obsidian12.Platform.isTablet;
    /** 最近一次画出来的行，全选按它算 */
    this.lastShown = [];
    /** 首屏：布局未就绪时为 true，renderRows 画加载态而不是空态 */
    this.loading = false;
    /** 每个运行中任务的耗时文本节点，每秒刷一次 */
    this.elapsed = [];
    this.refreshSoon = (0, import_obsidian12.debounce)(() => this.refresh(), 200, true);
    this.plugin = plugin;
    this.navigation = true;
  }
  getViewType() {
    return MANAGER_VIEW_TYPE;
  }
  getDisplayText() {
    return "\u8BBA\u6587\u7BA1\u7406";
  }
  getIcon() {
    return "book-open";
  }
  /** 视图状态（0.21.0）：当前分组、排序、搜索词、折叠的系列节，随工作区布局保存，重开回到原处。 */
  getState() {
    return {
      group: this.group,
      sort: { ...this.sort },
      query: this.query,
      collapsed: [...this.collapsed]
    };
  }
  /** 命令打开时传的是空对象（只有 type），这里只合并给了的键，不把没给的重置成默认。 */
  async setState(state, result) {
    const s = state ?? {};
    let changed = false;
    if (s.group === null || typeof s.group === "string") {
      this.group = s.group;
      changed = true;
    }
    const sort = s.sort;
    if (sort && typeof sort.key === "string" && (sort.dir === "asc" || sort.dir === "desc")) {
      this.sort = { key: sort.key, dir: sort.dir };
      changed = true;
    }
    if (typeof s.query === "string") {
      this.query = s.query;
      changed = true;
    }
    if (Array.isArray(s.collapsed)) {
      this.collapsed = new Set(s.collapsed.filter((k) => typeof k === "string"));
      changed = true;
    }
    await super.setState(state, result);
    if (changed && this.listEl) {
      if (this.searchInput) {
        this.searchInput.value = this.query;
        this.searchEl.toggleClass("has-value", this.query !== "");
        if (this.query !== "" && !this.readOnly) this.setSearching(true);
      }
      this.refresh();
    }
  }
  saveViewState() {
    this.app.workspace.requestSaveLayout();
  }
  /** 0.13.3 排查：核心 View.open 里 load() 若同步抛错，会被 leaf.open 吞成一行 console.error；这里先落盘再往上抛。 */
  load() {
    logInfo("manager", "\u89C6\u56FE load \u5F00\u59CB");
    try {
      super.load();
    } catch (e) {
      logError("manager", "\u89C6\u56FE load \u629B\u9519", e);
      throw e;
    }
    logInfo("manager", "\u89C6\u56FE load \u5B8C\u6210", { heroTitleEl: !!this.heroTitleEl, contentChildren: this.contentEl.childElementCount });
  }
  async onOpen() {
    logInfo("manager", "\u89C6\u56FE onOpen \u5F00\u59CB", {
      readOnly: this.readOnly,
      phone: this.phone,
      tablet: this.tablet,
      layoutReady: this.app.workspace.layoutReady
    });
    try {
      this.openInner();
    } catch (e) {
      logError("manager", "\u89C6\u56FE onOpen \u5931\u8D25", e);
      throw e;
    }
    logInfo("manager", "\u89C6\u56FE onOpen \u5B8C\u6210", { rows: this.rows.length });
  }
  openInner() {
    this.buildDom();
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        if (this.inNotesFolder(file.path)) this.refreshSoon();
      })
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        if (this.inNotesFolder(file.path) || this.inNotesFolder(oldPath)) this.refreshSoon();
      })
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (this.inNotesFolder(file.path)) this.refreshSoon();
      })
    );
    this.registerEvent(
      this.app.vault.on("create", (file) => {
        if (this.inNotesFolder(file.path)) this.refreshSoon();
      })
    );
    this.registerEvent(
      this.app.vault.on(
        "config-changed",
        () => this.syncReadableWidth()
      )
    );
    this.register(this.plugin.jobs.onChange(() => this.renderTasks()));
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => this.fitTabs());
      ro.observe(this.tabsEl);
      this.register(() => ro.disconnect());
    }
    this.registerInterval(window.setInterval(() => this.tickElapsed(), 1e3));
    this.loading = !this.app.workspace.layoutReady;
    this.refresh();
    if (this.loading) {
      this.app.workspace.onLayoutReady(() => {
        this.loading = false;
        this.refresh();
      });
    }
  }
  async onClose() {
  }
  // ── 数据 ────────────────────────────────────────────────────────────
  inNotesFolder(path) {
    return path.startsWith((0, import_obsidian12.normalizePath)(this.plugin.settings.notesFolder) + "/");
  }
  /**
   * 从 metadataCache 取一遍论文笔记。
   * 旧的独立译文笔记（`… 中文翻译.md`）不当论文显示，但会记进 legacy 集合——
   * 0.2.0 之前翻译的论文，译文徽章要靠它才亮得起来。
   */
  collectRows() {
    const prefix = (0, import_obsidian12.normalizePath)(this.plugin.settings.notesFolder) + "/";
    const files = this.app.vault.getMarkdownFiles().filter((f) => f.path.startsWith(prefix));
    const legacy = new Set(files.filter((f) => isTranslationNote(f.basename)).map((f) => f.basename));
    return buildRows(
      files.map((file) => {
        const cache = this.app.metadataCache.getFileCache(file);
        return {
          path: file.path,
          basename: file.basename,
          frontmatter: cache?.frontmatter ?? {},
          headings: (cache?.headings ?? []).map((h) => ({ level: h.level, heading: h.heading })),
          hasLegacyTranslation: legacy.has(legacyTranslationName(file.basename))
        };
      })
    );
  }
  fileFor(row) {
    const file = this.app.vault.getAbstractFileByPath(row.path);
    return file instanceof import_obsidian12.TFile ? file : null;
  }
  /** 分组栏的顺序：设置里的顺序在前，笔记里冒出来的补在后 */
  groups() {
    return mergeGroups(this.plugin.settings.groups, this.rows);
  }
  /** 当前分组栏选中范围内的行（状态筛选与搜索之前） */
  rowsInGroup() {
    return filterRows(this.rows, { group: this.group });
  }
  /** 重取数据并重画（搜索行与任务行不动）。 */
  refresh() {
    this.rows = this.collectRows();
    const merged = this.groups();
    if (merged.join("\0") !== this.plugin.settings.groups.join("\0")) void this.persistGroups(merged);
    if (this.group !== null && this.group !== "" && !this.groups().includes(this.group)) this.group = null;
    this.renderHero();
    this.renderTabs();
    this.renderSortButton();
    this.renderRows();
  }
  // ── 骨架 ────────────────────────────────────────────────────────────
  /** 「可读行宽」开着 → pd-readable（列封顶 --pd-col 居中）；关着 → 铺满视图 */
  syncReadableWidth() {
    const vault = this.app.vault;
    const on = vault.getConfig ? vault.getConfig("readableLineLength") !== false : true;
    this.contentEl.toggleClass("pd-readable", on);
  }
  buildDom() {
    const root = this.contentEl;
    root.empty();
    root.addClass("pd-mgr");
    root.toggleClass("is-readonly", this.readOnly);
    root.toggleClass("pd-phone", this.phone);
    root.toggleClass("pd-tablet", this.tablet);
    this.syncReadableWidth();
    this.scrollEl = root.createDiv({ cls: "pd-mgr-scroll" });
    const page = this.scrollEl.createDiv({ cls: "pd-mgr-page" });
    if (this.readOnly) {
      this.addAction("settings", "\u8BBE\u7F6E", () => this.openSettings());
    } else {
      this.buildHero(page);
    }
    this.tabsEl = page.createDiv({ cls: "pd-mgr-tabs", attr: { role: "tablist", "aria-label": "\u5206\u7EC4" } });
    this.toolsEl = page.createDiv({ cls: "pd-mgr-tools" });
    const search = this.toolsEl.createDiv({ cls: "pd-mgr-search" });
    this.searchEl = search;
    (0, import_obsidian12.setIcon)(search.createSpan({ cls: "pd-mgr-search-icon" }), "search");
    const input = search.createEl("input", {
      cls: "pd-mgr-search-input",
      attr: { type: "search", placeholder: "\u641C\u7D22\u7B80\u79F0\u3001\u6807\u9898\u3001\u4F5C\u8005\u3001\u53D1\u8868\u4E8E", "aria-label": "\u641C\u7D22\u8BBA\u6587" }
    });
    this.searchInput = input;
    input.addEventListener("input", () => {
      this.query = input.value;
      search.toggleClass("has-value", input.value !== "");
      this.renderRows();
    });
    input.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      if (this.query !== "") this.clearSearch();
      else this.setSearching(false);
    });
    const clear = search.createEl("button", {
      cls: "pd-mgr-search-clear",
      attr: { type: "button", "aria-label": "\u6E05\u9664\u641C\u7D22" }
    });
    (0, import_obsidian12.setIcon)(clear, "circle-x");
    clear.addEventListener("mousedown", (ev) => ev.preventDefault());
    clear.addEventListener("click", () => this.clearSearch());
    this.sortBtn = this.toolsEl.createEl("button", {
      cls: "pd-mgr-chip pd-mgr-sortbtn",
      attr: { type: "button", "aria-label": "\u6392\u5E8F" }
    });
    this.sortBtn.addEventListener("click", (ev) => this.showSortMenu(ev));
    this.listEl = page.createDiv({ cls: "pd-mgr-list", attr: { role: "list" } });
    this.countEl = page.createDiv({ cls: "pd-mgr-count", attr: { "aria-live": "polite", "aria-atomic": "true" } });
    this.tasksEl = page.createDiv({ cls: "pd-mgr-tasks" });
    if (!this.readOnly) this.buildSelbar(root);
    root.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (this.selecting) {
        ev.preventDefault();
        this.setSelecting(false);
      }
    });
    this.renderTasks();
    if (this.readOnly) this.bindPressFeedback(root);
  }
  /** 页眉：标题（跟分组走，收起分组栏时它就是分组选择器）+ 一句统计；右边搜索 / 排序 / 更多 + 导入 PDF */
  buildHero(page) {
    const hero = page.createDiv({ cls: "pd-mgr-hero" });
    const text = hero.createDiv({ cls: "pd-mgr-hero-text" });
    this.heroTitleEl = text.createEl("h1", { cls: "pd-mgr-h1" });
    this.heroSubEl = text.createDiv({ cls: "pd-mgr-sub" });
    const actions = hero.createDiv({ cls: "pd-mgr-hero-actions" });
    this.searchBtn = this.iconButton(actions, "\u641C\u7D22", "search", () => this.setSearching(!this.contentEl.hasClass("is-searching")));
    this.iconButton(actions, "\u6392\u5E8F", "arrow-up-down", (ev) => this.showSortMenu(ev));
    this.iconButton(actions, "\u66F4\u591A", "ellipsis", (ev) => this.showMoreMenu(ev));
    this.actionButton(actions, "\u5BFC\u5165 PDF", "file-plus", () => void pickAndEnqueue(this.plugin));
  }
  /** 选择模式的浮动动作条：已选 N 篇 · 生成处理指令 · 移到分组 · 全选 · 完成 */
  buildSelbar(root) {
    const bar = root.createDiv({ cls: "pd-mgr-selbar", attr: { role: "toolbar", "aria-label": "\u5DF2\u9009\u8BBA\u6587\u7684\u64CD\u4F5C" } });
    this.selbarCountEl = bar.createSpan({ cls: "pd-mgr-selbar-count" });
    this.selbarGenBtn = this.actionButton(bar, "\u751F\u6210\u5904\u7406\u6307\u4EE4", "clipboard-list", () => void this.generateForSelected());
    this.selbarMoveBtn = bar.createEl("button", { cls: "pd-mgr-btn", attr: { type: "button" } });
    (0, import_obsidian12.setIcon)(this.selbarMoveBtn.createSpan({ cls: "pd-mgr-btn-icon" }), "folder");
    this.selbarMoveBtn.createSpan({ text: "\u79FB\u5230\u5206\u7EC4" });
    (0, import_obsidian12.setIcon)(this.selbarMoveBtn.createSpan({ cls: "pd-mgr-chip-dir" }), "chevron-down");
    this.selbarMoveBtn.addEventListener("click", (ev) => this.showBulkMoveMenu(ev));
    this.selbarSeriesBtn = bar.createEl("button", { cls: "pd-mgr-btn pd-mgr-selbar-series", attr: { type: "button" } });
    (0, import_obsidian12.setIcon)(this.selbarSeriesBtn.createSpan({ cls: "pd-mgr-btn-icon" }), "list");
    this.selbarSeriesBtn.createSpan({ text: "\u79FB\u5230\u7CFB\u5217" });
    (0, import_obsidian12.setIcon)(this.selbarSeriesBtn.createSpan({ cls: "pd-mgr-chip-dir" }), "chevron-down");
    this.selbarSeriesBtn.addEventListener("click", (ev) => this.showBulkSeriesMenu(ev));
    const all = bar.createEl("button", { cls: "pd-mgr-btn", attr: { type: "button" }, text: "\u5168\u9009" });
    all.addEventListener("click", () => {
      for (const r of this.lastShown) this.selected.add(r.path);
      this.renderRows();
    });
    this.iconButton(bar, "\u5B8C\u6210", "x", () => this.setSelecting(false));
  }
  /** 触屏按下态：iOS 上按钮的 :active 不可靠、:hover 点一下会粘住，改由 touch 事件切 `is-pressed`。
      一处代理在根元素上，行主体按下时亮整行（父级 .pd-mgr-row），其余控件亮自己。手指一动（滚动）就撤掉。 */
  bindPressFeedback(root) {
    const SELECTOR = ".pd-mgr-row-main, .pd-mgr-chip, .pd-mgr-more, .pd-mgr-btn, .pd-mgr-ib, .pd-mgr-tab, .pd-mgr-tab-add, .pd-mgr-tab-more, .pd-mgr-search-clear, .pd-mgr-sech";
    let pressed = null;
    const release = () => {
      pressed?.removeClass("is-pressed");
      pressed = null;
    };
    root.addEventListener(
      "touchstart",
      (ev) => {
        release();
        const hit = ev.target?.closest(SELECTOR) ?? null;
        if (!hit) return;
        pressed = hit.hasClass("pd-mgr-row-main") ? hit.parentElement ?? hit : hit;
        pressed.addClass("is-pressed");
      },
      { passive: true }
    );
    root.addEventListener("touchend", release, { passive: true });
    root.addEventListener("touchcancel", release, { passive: true });
    root.addEventListener("touchmove", release, { passive: true });
  }
  /** 主按钮：墨色底、带字 */
  actionButton(parent, label, icon, onClick) {
    const btn = parent.createEl("button", {
      cls: "pd-mgr-btn mod-cta",
      attr: { type: "button", "aria-label": label }
    });
    (0, import_obsidian12.setIcon)(btn.createSpan({ cls: "pd-mgr-btn-icon" }), icon);
    btn.createSpan({ cls: "pd-mgr-btn-text", text: label });
    btn.addEventListener("click", onClick);
    return btn;
  }
  /** 次要按钮：淡底、带字 */
  plainButton(parent, label, icon, onClick) {
    const btn = parent.createEl("button", { cls: "pd-mgr-btn", attr: { type: "button" } });
    (0, import_obsidian12.setIcon)(btn.createSpan({ cls: "pd-mgr-btn-icon" }), icon);
    btn.createSpan({ cls: "pd-mgr-btn-text", text: label });
    btn.addEventListener("click", onClick);
    return btn;
  }
  /** 图标钮：透明、三级灰，名字放 tooltip */
  iconButton(parent, label, icon, onClick) {
    const btn = parent.createEl("button", {
      cls: "pd-mgr-ib",
      attr: { type: "button", "aria-label": label, title: label }
    });
    (0, import_obsidian12.setIcon)(btn, icon);
    btn.addEventListener("click", onClick);
    return btn;
  }
  /** 搜索行开合（桌面）；收起时顺带清空搜索 */
  setSearching(on) {
    this.contentEl.toggleClass("is-searching", on);
    this.searchBtn?.toggleClass("is-on", on);
    this.searchBtn?.setAttribute("aria-expanded", String(on));
    if (on) {
      window.setTimeout(() => this.searchInput.focus(), 0);
    } else if (this.query !== "") {
      this.query = "";
      this.searchInput.value = "";
      this.searchEl.removeClass("has-value");
      this.renderRows();
    }
  }
  /** 清空搜索：清除钮与空结果态的「清除搜索」共用；末尾把焦点还给输入框。 */
  clearSearch() {
    this.query = "";
    this.searchInput.value = "";
    this.searchEl.removeClass("has-value");
    this.renderRows();
    this.searchInput.focus();
  }
  openSettings() {
    const setting = this.app.setting;
    if (!setting) {
      new import_obsidian12.Notice("\u6253\u4E0D\u5F00\u8BBE\u7F6E\u9875\uFF0C\u8BF7\u4ECE\u300C\u8BBE\u7F6E \u2192 \u7B2C\u4E09\u65B9\u63D2\u4EF6 \u2192 Paper Desk\u300D\u8FDB\u5165\u3002");
      return;
    }
    setting.open();
    setting.openTabById("paper-desk");
  }
  /** 页眉「…」：选择论文、扫描、自检、设置 */
  showMoreMenu(ev) {
    const menu = new import_obsidian12.Menu();
    menu.addItem(
      (i) => i.setTitle(this.selecting ? "\u5B8C\u6210\u9009\u62E9" : "\u9009\u62E9\u8BBA\u6587\u2026").setIcon("list-checks").onClick(() => this.setSelecting(!this.selecting))
    );
    menu.addSeparator();
    menu.addItem((i) => i.setTitle("\u626B\u63CF\u6587\u4EF6\u5939").setIcon("folder-search").onClick(() => runScan(this.plugin)));
    menu.addItem((i) => i.setTitle("\u81EA\u68C0").setIcon("stethoscope").onClick(() => openSelfCheck(this.plugin)));
    menu.addItem((i) => i.setTitle("\u8BBE\u7F6E").setIcon("settings").onClick(() => this.openSettings()));
    menu.showAtMouseEvent(ev);
  }
  // ── 分组标签行 ──────────────────────────────────────────────────────
  renderTabs() {
    this.tabsEl.empty();
    const counts = countByGroup(this.rows);
    this.tab("\u5168\u90E8", null, this.rows.length);
    this.tab("\u672A\u5206\u7EC4", "", counts[""] ?? 0);
    const groups = this.groups();
    if (groups.length > 0) this.tabsEl.createSpan({ cls: "pd-mgr-tab-sep", attr: { "aria-hidden": "true" } });
    for (const name of groups) this.tab(name, name, counts[name] ?? 0);
    this.tabsMoreBtn = this.tabsEl.createEl("button", {
      cls: "pd-mgr-tab pd-mgr-tab-more",
      attr: { type: "button", "aria-haspopup": "menu", "aria-label": "\u66F4\u591A\u5206\u7EC4" }
    });
    this.tabsMoreBtn.addEventListener("click", (ev) => this.showOverflowMenu(ev));
    const add = this.tabsEl.createEl("button", {
      cls: "pd-mgr-tab-add",
      attr: { type: "button", "aria-label": "\u65B0\u5EFA\u5206\u7EC4", title: "\u65B0\u5EFA\u5206\u7EC4" }
    });
    (0, import_obsidian12.setIcon)(add, "plus");
    add.addEventListener("click", () => this.promptNewGroup());
    this.fitTabs();
  }
  /**
   * 标签行一行封顶（0.21.0）：按宽度从左往右放，放不下的分组标签收进「更多 N」；
   * 当前分组一定可见（它在尾巴里就把最后一枚可见的换出去）。拖行归组时 CSS 把收起的全部放出来（允许换行）。
   */
  fitTabs() {
    const more = this.tabsMoreBtn;
    if (!more || !this.tabsEl.isConnected) return;
    const tabs = Array.from(this.tabsEl.querySelectorAll(".pd-mgr-tab.is-group"));
    for (const t of tabs) t.removeClass("is-overflow");
    more.hide();
    this.overflowGroups = [];
    if (tabs.length === 0) return;
    const available = this.tabsEl.clientWidth;
    if (available <= 0) return;
    const gap = parseFloat(getComputedStyle(this.tabsEl).columnGap) || 20;
    const fixed = Array.from(this.tabsEl.children).filter((el) => !el.hasClass("is-group") && el !== more);
    let used = fixed.reduce((n, el) => n + el.offsetWidth + gap, 0);
    more.setText("\u66F4\u591A 99");
    more.show();
    const moreWidth = more.offsetWidth + gap;
    more.hide();
    const fitsAll = used + tabs.reduce((n, t) => n + t.offsetWidth + gap, 0) <= available + gap;
    if (fitsAll) return;
    const limit = available - moreWidth;
    const visible = [];
    const hidden = [];
    for (const t of tabs) {
      const w = t.offsetWidth + gap;
      if (hidden.length === 0 && used + w <= limit) {
        used += w;
        visible.push(t);
      } else {
        hidden.push(t);
      }
    }
    const active = hidden.find((t) => t.hasClass("is-active"));
    if (active && visible.length > 0) {
      const last = visible[visible.length - 1];
      this.tabsEl.insertBefore(active, last);
      hidden.splice(hidden.indexOf(active), 1);
      hidden.unshift(last);
      visible[visible.length - 1] = active;
    }
    for (const t of hidden) t.addClass("is-overflow");
    this.overflowGroups = hidden.map((t) => t.dataset.group ?? "").filter((g) => g !== "");
    more.setText(`\u66F4\u591A ${hidden.length}`);
    more.show();
  }
  /** 「更多 N」的菜单：收起来的分组，点了就切过去（分组本身的改名 / 删除仍在右键菜单里） */
  showOverflowMenu(ev) {
    const menu = new import_obsidian12.Menu();
    menu.setNoIcon();
    const counts = countByGroup(this.rows);
    for (const name of this.overflowGroups) {
      menu.addItem(
        (i) => i.setTitle(`${name}\uFF08${counts[name] ?? 0}\uFF09`).setChecked(this.group === name).onClick(() => this.selectGroup(name))
      );
    }
    menu.showAtMouseEvent(ev);
  }
  /** 一枚分组标签：既是筛选，也是拖放目标（全部除外）。计数不画（样稿定的），留在读屏标签与分组菜单里。
      桌面右键分组标签开改名 / 删除；触屏没有右键，再点一次已选中的分组标签开同一张菜单。 */
  tab(label, group, count) {
    const active = this.group === group;
    const item = this.tabsEl.createEl("button", {
      cls: `pd-mgr-tab${active ? " is-active" : ""}${group !== null && group !== "" ? " is-group" : ""}`,
      attr: { type: "button", role: "tab", "aria-selected": String(active), "aria-label": `${label}\uFF0C${count} \u7BC7` },
      text: label
    });
    if (group !== null && group !== "") item.dataset.group = group;
    item.addEventListener("click", (ev) => {
      if (active && this.readOnly && group !== null && group !== "") this.showGroupMenu(group, ev);
      else this.selectGroup(group);
    });
    if (group !== null && group !== "") {
      item.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        this.showGroupMenu(group, ev);
      });
    }
    if (group !== null) {
      item.addEventListener("dragover", (ev) => {
        if (!ev.dataTransfer?.types.includes(DRAG_MIME)) return;
        ev.preventDefault();
        ev.dataTransfer.dropEffect = "move";
        item.addClass("is-drop");
      });
      item.addEventListener("dragleave", () => item.removeClass("is-drop"));
      item.addEventListener("drop", (ev) => {
        item.removeClass("is-drop");
        const path = ev.dataTransfer?.getData(DRAG_MIME) ?? "";
        if (path === "") return;
        ev.preventDefault();
        void this.setGroupByPath(path, group);
      });
    }
  }
  selectGroup(group) {
    this.group = group;
    if (group !== null && this.sort.key === "group") this.sort = { ...DEFAULT_SORT };
    this.renderHero();
    this.renderTabs();
    this.renderSortButton();
    this.renderRows();
    this.saveViewState();
  }
  promptNewGroup(onCreated) {
    new GroupNameModal(this.app, {
      title: "\u65B0\u5EFA\u5206\u7EC4",
      submitLabel: "\u65B0\u5EFA",
      taken: this.groups(),
      onSubmit: (name) => {
        void this.persistGroups([...this.plugin.settings.groups, name]).then(() => {
          this.refresh();
          onCreated?.(name);
        });
      }
    }).open();
  }
  promptRenameGroup(group) {
    new GroupNameModal(this.app, {
      title: "\u91CD\u547D\u540D\u5206\u7EC4",
      initial: group,
      submitLabel: "\u91CD\u547D\u540D",
      taken: this.groups().filter((g) => g !== group),
      onSubmit: (name) => void this.renameGroup(group, name)
    }).open();
  }
  promptDeleteGroup(group) {
    const n = this.rows.filter((r) => r.group === group).length;
    new ConfirmModal(this.app, {
      title: `\u5220\u9664\u5206\u7EC4\u300C${group}\u300D`,
      body: n === 0 ? "\u8FD9\u4E2A\u5206\u7EC4\u662F\u7A7A\u7684\uFF0C\u5220\u6389\u4E0D\u5F71\u54CD\u4EFB\u4F55\u7B14\u8BB0\u3002" : `\u7EC4\u91CC\u7684 ${n} \u7BC7\u8BBA\u6587\u4F1A\u53D8\u6210\u672A\u5206\u7EC4\uFF08\u53EA\u6E05\u6389\u5B83\u4EEC\u7B14\u8BB0\u91CC\u7684 group \u5C5E\u6027\uFF0C\u7B14\u8BB0\u672C\u8EAB\u4E0D\u52A8\uFF09\u3002`,
      confirmLabel: "\u5220\u9664",
      danger: true,
      onConfirm: () => void this.deleteGroup(group)
    }).open();
  }
  /** 分组标签的右键菜单（桌面）；触屏没有右键，再点一次已选中的分组标签也开它。 */
  showGroupMenu(group, ev) {
    const menu = new import_obsidian12.Menu();
    const first = this.groups()[0] === group;
    menu.addItem(
      (i) => i.setTitle("\u7F6E\u9876").setIcon("arrow-up").setDisabled(first).onClick(() => void this.moveGroupToFront(group))
    );
    menu.addItem((i) => i.setTitle("\u91CD\u547D\u540D").setIcon("pencil").onClick(() => this.promptRenameGroup(group)));
    menu.addItem(
      (i) => i.setTitle("\u5220\u9664\u5206\u7EC4").setIcon("trash-2").setWarning(true).onClick(() => this.promptDeleteGroup(group))
    );
    menu.showAtMouseEvent(ev);
  }
  async persistGroups(groups) {
    this.plugin.settings.groups = groups;
    await this.plugin.saveSettings();
  }
  /** 分组标签右键「置顶」（0.21.0）：挪到设置顺序的最前面 */
  async moveGroupToFront(group) {
    await this.persistGroups([group, ...this.groups().filter((g) => g !== group)]);
    this.refresh();
  }
  // ── 系列：分组内的第二层（0.21.0）────────────────────────────────────
  /** 某个分组里系列的显示顺序：设置里的在前，笔记里冒出来的补后 */
  seriesOrder(group) {
    return mergeSeries(this.plugin.settings.series[group] ?? [], this.rows.filter((r) => r.group === group));
  }
  async persistSeries(group, order) {
    this.plugin.settings.series = { ...this.plugin.settings.series, [group]: order };
    await this.plugin.saveSettings();
  }
  /** 写 frontmatter 的 series；空串 = 删掉该字段 */
  async setSeries(file, series) {
    try {
      await this.plugin.notes.setFrontmatter(file, { [SERIES_FIELD]: series === "" ? null : series });
    } catch (e) {
      new import_obsidian12.Notice(`\u7CFB\u5217\u5199\u5165\u5931\u8D25\uFF1A${e instanceof Error ? e.message : String(e)}`);
    }
  }
  collapsedKey(group, series) {
    return `${group}\0${series}`;
  }
  toggleSection(group, series) {
    const key = this.collapsedKey(group, series);
    if (this.collapsed.has(key)) this.collapsed.delete(key);
    else this.collapsed.add(key);
    this.renderRows();
    this.saveViewState();
  }
  promptNewSeries(group, onCreated) {
    new GroupNameModal(this.app, {
      title: `\u5728\u300C${group}\u300D\u91CC\u65B0\u5EFA\u7CFB\u5217`,
      fieldLabel: "\u7CFB\u5217\u540D",
      submitLabel: "\u65B0\u5EFA",
      taken: this.seriesOrder(group),
      onSubmit: (name) => {
        void this.persistSeries(group, [...this.seriesOrder(group), name]).then(() => onCreated(name));
      }
    }).open();
  }
  /** 「移到系列」一组菜单项：当前所在系列打勾禁用；末尾「移出系列」「新建系列并移入…」 */
  addSeriesItems(menu, group, current, apply) {
    for (const name of this.seriesOrder(group)) {
      const on = current === name;
      menu.addItem(
        (i) => i.setTitle(`\u79FB\u5230\u300C${name}\u300D`).setIcon("list").setChecked(on).setDisabled(on).onClick(() => apply(name))
      );
    }
    if (current !== "" && current !== null) {
      menu.addItem((i) => i.setTitle("\u79FB\u51FA\u7CFB\u5217").setIcon("folder-minus").onClick(() => apply("")));
    }
    menu.addItem(
      (i) => i.setTitle("\u65B0\u5EFA\u7CFB\u5217\u5E76\u79FB\u5165\u2026").setIcon("folder-plus").onClick(() => this.promptNewSeries(group, apply))
    );
  }
  /** 动作条「移到系列」：只在选中了具体分组时可用，把勾选的全部移进同一个系列 */
  showBulkSeriesMenu(ev) {
    const group = this.group;
    if (group === null || group === "") return;
    const files = this.selectedNotes();
    if (files.length === 0) return;
    const menu = new import_obsidian12.Menu();
    this.addSeriesItems(menu, group, null, (series) => {
      void (async () => {
        for (const f of files) await this.setSeries(f, series);
        new import_obsidian12.Notice(series === "" ? `${files.length} \u7BC7\u5DF2\u79FB\u51FA\u7CFB\u5217` : `${files.length} \u7BC7\u5DF2\u79FB\u5230\u300C${series}\u300D`);
      })();
    });
    menu.showAtMouseEvent(ev);
  }
  async setGroupByPath(path, group) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian12.TFile)) return;
    await this.setGroup(file, group);
  }
  /** 归组 = 写 frontmatter 的 group；空串 = 删掉该字段。换了分组就连 series 一起清掉（系列只在原分组里有意义）。 */
  async setGroup(file, group) {
    try {
      const before = this.plugin.notes.getFrontmatter(file);
      const prev = typeof before[GROUP_FIELD] === "string" ? before[GROUP_FIELD].trim() : "";
      const data = { [GROUP_FIELD]: group === "" ? null : group };
      if (prev !== group) data[SERIES_FIELD] = null;
      await this.plugin.notes.setFrontmatter(file, data);
    } catch (e) {
      new import_obsidian12.Notice(`\u5206\u7EC4\u5199\u5165\u5931\u8D25\uFF1A${e instanceof Error ? e.message : String(e)}`);
    }
  }
  async renameGroup(from, to) {
    const stored = this.plugin.settings.groups.includes(from) ? this.plugin.settings.groups.map((g) => g === from ? to : g) : [...this.plugin.settings.groups, to];
    await this.persistGroups(stored);
    const members = this.rows.filter((r) => r.group === from);
    for (const row of members) {
      const file = this.fileFor(row);
      if (file) await this.setGroup(file, to);
    }
    if (this.group === from) this.group = to;
    new import_obsidian12.Notice(members.length === 0 ? `\u5DF2\u91CD\u547D\u540D\u4E3A\u300C${to}\u300D` : `\u5DF2\u91CD\u547D\u540D\u4E3A\u300C${to}\u300D\uFF0C\u66F4\u65B0\u4E86 ${members.length} \u7BC7\u7B14\u8BB0`);
    this.refresh();
  }
  async deleteGroup(group) {
    await this.persistGroups(this.plugin.settings.groups.filter((g) => g !== group));
    const members = this.rows.filter((r) => r.group === group);
    for (const row of members) {
      const file = this.fileFor(row);
      if (file) await this.setGroup(file, "");
    }
    if (this.group === group) this.group = null;
    new import_obsidian12.Notice(members.length === 0 ? `\u5DF2\u5220\u9664\u5206\u7EC4\u300C${group}\u300D` : `\u5DF2\u5220\u9664\u5206\u7EC4\u300C${group}\u300D\uFF0C${members.length} \u7BC7\u8BBA\u6587\u53D8\u4E3A\u672A\u5206\u7EC4`);
    this.refresh();
  }
  // ── 页眉标题与统计 ───────────────────────────────────────────────────
  scopeLabel() {
    return this.group === null ? "\u8BBA\u6587\u5E93" : this.group === "" ? "\u672A\u5206\u7EC4" : this.group;
  }
  renderHero() {
    if (!this.heroTitleEl || !this.heroSubEl) return;
    this.heroTitleEl.setText(this.scopeLabel());
    const scoped = this.rowsInGroup();
    if (this.rows.length === 0) {
      this.heroSubEl.setText("\u8FD8\u6CA1\u6709\u8BBA\u6587");
      return;
    }
    if (scoped.length === 0) {
      this.heroSubEl.setText("\u8FD9\u4E2A\u5206\u7EC4\u8FD8\u662F\u7A7A\u7684");
      return;
    }
    const parts = [`${scoped.length} \u7BC7`];
    const sections = this.lastSections?.filter((s) => s.name !== "").length ?? 0;
    if (sections > 0) parts.push(`${sections} \u4E2A\u7CFB\u5217`);
    this.heroSubEl.setText([...parts, ...this.artStats(scoped)].join(" \xB7 "));
  }
  /** 有译文 / 有概括的篇数（产物比状态更能说明「读到哪了」）；为零的不写 */
  artStats(scoped) {
    const translated = scoped.filter((r) => r.badges.translated).length;
    const summarized = scoped.filter((r) => r.badges.summarized).length;
    const parts = [];
    if (translated > 0) parts.push(`${translated} \u7BC7\u6709\u8BD1\u6587`);
    if (summarized > 0) parts.push(`${summarized} \u7BC7\u6709\u6982\u62EC`);
    return parts;
  }
  // ── 排序：一张菜单，列在上、方向在下 ──────────────────────────────────
  /** 只读工具条的排序 chip：显示当前列与方向 */
  renderSortButton() {
    this.sortBtn.empty();
    const current = SORT_KEYS.find((c) => c.key === this.sort.key);
    (0, import_obsidian12.setIcon)(this.sortBtn.createSpan({ cls: "pd-mgr-chip-icon" }), "arrow-up-down");
    this.sortBtn.createSpan({ cls: "pd-mgr-chip-text", text: current ? current.label : "\u6392\u5E8F" });
    (0, import_obsidian12.setIcon)(this.sortBtn.createSpan({ cls: "pd-mgr-chip-dir" }), "chevron-down");
    const dir = this.sort.dir === "asc" ? "\u5347\u5E8F" : "\u964D\u5E8F";
    this.sortBtn.setAttribute("aria-label", current ? `\u6392\u5E8F\uFF1A${current.label}\uFF0C${dir}` : "\u6392\u5E8F");
    this.sortBtn.setAttribute("aria-haspopup", "menu");
  }
  showSortMenu(ev) {
    const menu = new import_obsidian12.Menu();
    menu.setNoIcon();
    for (const column of SORT_KEYS) {
      if (column.key === "group" && this.group !== null) continue;
      const key = column.key;
      const on = key === this.sort.key;
      menu.addItem(
        (i) => i.setTitle(column.label).setChecked(on).onClick(() => {
          if (on) return;
          this.sort = nextSortState(this.sort, key);
          this.afterSortChange();
        })
      );
    }
    menu.addSeparator();
    const dirItem = (label, dir) => {
      menu.addItem(
        (i) => i.setTitle(label).setChecked(this.sort.dir === dir).onClick(() => {
          if (this.sort.dir === dir) return;
          this.sort = { key: this.sort.key, dir };
          this.afterSortChange();
        })
      );
    };
    dirItem("\u5347\u5E8F", "asc");
    dirItem("\u964D\u5E8F", "desc");
    menu.showAtMouseEvent(ev);
  }
  afterSortChange() {
    this.renderSortButton();
    this.renderRows();
    this.saveViewState();
  }
  // ── 列表 ────────────────────────────────────────────────────────────
  renderRows() {
    const scrollTop = this.scrollEl.scrollTop;
    this.listEl.empty();
    const scoped = this.rowsInGroup();
    const shown = sortRows(filterRows(scoped, { query: this.query }), this.sort);
    this.lastShown = shown;
    for (const path of [...this.selected]) {
      if (!this.rows.some((r) => r.path === path)) this.selected.delete(path);
    }
    if (this.rows.length === 0 && this.loading) {
      this.renderLoading();
    } else if (this.rows.length === 0) {
      this.renderEmptyVault();
    } else if (scoped.length === 0) {
      this.renderEmptyGroup();
    } else if (shown.length === 0) {
      this.renderEmptyFilter();
    } else {
      this.renderList(shown);
    }
    const count = this.rows.length === 0 ? this.loading ? "" : this.readOnly ? "\u6CA1\u6709\u8BBA\u6587" : "" : shown.length === scoped.length ? this.readOnly ? [`${scoped.length} \u7BC7\u8BBA\u6587`, ...this.artStats(scoped)].join(" \xB7 ") : "" : `\u663E\u793A ${shown.length} / ${scoped.length} \u7BC7`;
    if (this.countEl.getText() !== count) this.countEl.setText(count);
    this.scrollEl.scrollTop = scrollTop;
    this.renderSelbar();
  }
  /**
   * 列表主体：选中了具体分组、且组里有论文带 series 时按系列分节（0.21.0），否则平铺。
   * 节标题一行小字 + 篇数 + 折叠箭头；未分系列的行归到末尾的「未分系列」节。
   */
  renderList(shown) {
    const group = this.group;
    const sections = group !== null && group !== "" ? sectionRows(shown, this.seriesOrder(group)) : null;
    const prev = this.lastSections;
    this.lastSections = sections;
    if ((prev?.length ?? 0) !== (sections?.length ?? 0)) this.renderHero();
    if (!sections || group === null) {
      for (const row of shown) this.renderRow(row, this.listEl);
      return;
    }
    const order = this.seriesOrder(group);
    if (order.join("\0") !== (this.plugin.settings.series[group] ?? []).join("\0")) void this.persistSeries(group, order);
    for (const section of sections) {
      const name = section.name;
      const closed = this.collapsed.has(this.collapsedKey(group, name));
      const sec = this.listEl.createDiv({ cls: `pd-mgr-sec${closed ? " is-closed" : ""}` });
      const head = sec.createEl("button", {
        cls: "pd-mgr-sech",
        attr: { type: "button", "aria-expanded": String(!closed) }
      });
      (0, import_obsidian12.setIcon)(head.createSpan({ cls: "pd-mgr-sech-chev" }), "chevron-down");
      head.createSpan({ cls: "pd-mgr-sech-name", text: name === "" ? "\u672A\u5206\u7CFB\u5217" : name });
      head.createSpan({ cls: "pd-mgr-sech-count", text: String(section.rows.length) });
      head.addEventListener("click", () => this.toggleSection(group, name));
      const list = sec.createDiv({ cls: "pd-mgr-sec-list", attr: { role: "list" } });
      if (!closed) for (const row of section.rows) this.renderRow(row, list);
    }
  }
  // ── 选择模式与「生成处理指令」 ─────────────────────────────────────
  setSelecting(on) {
    if (this.readOnly) return;
    this.selecting = on;
    this.contentEl.toggleClass("is-selecting", on);
    if (!on) this.selected.clear();
    this.renderRows();
  }
  toggleSelect(row, rowEl) {
    const on = !this.selected.has(row.path);
    if (on) this.selected.add(row.path);
    else this.selected.delete(row.path);
    rowEl.toggleClass("is-selected", on);
    rowEl.querySelector(".pd-mgr-check")?.setAttribute("aria-checked", String(on));
    this.renderSelbar();
  }
  renderSelbar() {
    if (!this.selbarCountEl || !this.selbarGenBtn || !this.selbarMoveBtn) return;
    const n = this.selected.size;
    this.selbarCountEl.setText(n === 0 ? "\u8FD8\u6CA1\u52FE\u9009" : `\u5DF2\u9009 ${n} \u7BC7`);
    this.selbarGenBtn.disabled = n === 0;
    this.selbarMoveBtn.disabled = n === 0;
    if (this.selbarSeriesBtn) {
      const inGroup = this.group !== null && this.group !== "";
      this.selbarSeriesBtn.toggle(inGroup);
      this.selbarSeriesBtn.disabled = n === 0 || !inGroup;
    }
    this.selbarGenBtn.setAttribute("title", n > 0 ? `\u4E3A\u52FE\u9009\u7684 ${n} \u7BC7\u62FC\u597D\u63D0\u793A\u8BCD\u5E76\u590D\u5236` : "\u5148\u52FE\u9009\u8BBA\u6587");
  }
  selectedNotes() {
    return [...this.selected].map((p) => this.app.vault.getAbstractFileByPath(p)).filter((f) => f instanceof import_obsidian12.TFile);
  }
  async generateForSelected() {
    await generateInstructions(this.plugin, this.selectedNotes());
  }
  /** 动作条「移到分组」：把勾选的全部移进一个组（未分组 = 清字段），也可新建 */
  showBulkMoveMenu(ev) {
    const files = this.selectedNotes();
    if (files.length === 0) return;
    const menu = new import_obsidian12.Menu();
    const move = async (group) => {
      for (const f of files) await this.setGroup(f, group);
      new import_obsidian12.Notice(group === "" ? `${files.length} \u7BC7\u5DF2\u79FB\u51FA\u5206\u7EC4` : `${files.length} \u7BC7\u5DF2\u79FB\u5230\u300C${group}\u300D`);
    };
    for (const name of this.groups()) {
      menu.addItem((i) => i.setTitle(`\u79FB\u5230\u300C${name}\u300D`).setIcon("folder").onClick(() => void move(name)));
    }
    menu.addItem((i) => i.setTitle("\u79FB\u51FA\u5206\u7EC4").setIcon("folder-minus").onClick(() => void move("")));
    menu.addSeparator();
    menu.addItem(
      (i) => i.setTitle("\u65B0\u5EFA\u5206\u7EC4\u5E76\u79FB\u5165\u2026").setIcon("folder-plus").onClick(() => this.promptNewGroup((name) => void move(name)))
    );
    menu.showAtMouseEvent(ev);
  }
  confirmTrash(row, file) {
    new ConfirmModal(this.app, {
      title: `\u5220\u9664\u300C${row.title}\u300D`,
      body: `\u7B14\u8BB0\u548C\u5B83\u7684\u8D44\u6599\u6587\u4EF6\u5939\uFF08PDF\u3001\u6B63\u6587\u3001\u56FE\u8868\uFF09\u4F1A\u4E00\u8D77\u79FB\u5230 ${trashFolder(this.plugin)}/\uFF0C\u4E0D\u4F1A\u76F4\u63A5\u5220\u9664\uFF1B\u6E05\u7A7A\u90A3\u4E2A\u6587\u4EF6\u5939\u7531\u4F60\u81EA\u5DF1\u505A\u3002`,
      confirmLabel: "\u79FB\u5230\u5F85\u5220\u9664",
      danger: true,
      onConfirm: () => {
        void trashPaper(this.plugin, file).then((moved) => {
          this.selected.delete(row.path);
          new import_obsidian12.Notice(`\u5DF2\u79FB\u5230\u5F85\u5220\u9664\uFF1A${moved.length} \u9879`, 6e3);
        }).catch((e) => new import_obsidian12.Notice(`\u5220\u9664\u5931\u8D25\uFF1A${e instanceof Error ? e.message : String(e)}`, 8e3));
      }
    }).open();
  }
  // ── 空状态 ──────────────────────────────────────────────────────────
  renderLoading() {
    const empty = this.listEl.createDiv({ cls: "pd-mgr-empty is-loading", attr: { "aria-busy": "true" } });
    (0, import_obsidian12.setIcon)(empty.createDiv({ cls: "pd-mgr-empty-icon" }), "loader");
    empty.createDiv({ cls: "pd-mgr-empty-title", text: "\u6B63\u5728\u8BFB\u53D6\u8BBA\u6587\u5E93\u2026" });
  }
  renderEmptyVault() {
    const empty = this.listEl.createDiv({ cls: "pd-mgr-empty" });
    (0, import_obsidian12.setIcon)(empty.createDiv({ cls: "pd-mgr-empty-icon" }), "book-open");
    empty.createDiv({ cls: "pd-mgr-empty-title", text: "\u8FD8\u6CA1\u6709\u8BBA\u6587" });
    if (this.readOnly) {
      empty.createDiv({
        cls: "pd-mgr-empty-body",
        text: `\u300C${this.plugin.settings.notesFolder}\u300D\u91CC\u8FD8\u6CA1\u6709\u8BBA\u6587\u7B14\u8BB0\u3002\u5BFC\u5165\u8981\u5728 Mac \u4E0A\u505A\uFF0C\u624B\u673A\u7AEF\u53EA\u80FD\u6D4F\u89C8\u3002`
      });
      return;
    }
    empty.createDiv({
      cls: "pd-mgr-empty-body",
      text: `\u300C${this.plugin.settings.notesFolder}\u300D\u91CC\u8FD8\u6CA1\u6709\u8BBA\u6587\u7B14\u8BB0\u3002\u5BFC\u5165 PDF \u4F1A\u590D\u5236 PDF\u3001\u6309\u6A21\u677F\u5EFA\u597D\u7B14\u8BB0\u9AA8\u67B6\u5E76\u62BD\u51FA\u8D44\u6599\uFF1B\u5DF2\u7ECF\u628A PDF \u653E\u8FDB\u8D44\u6599\u6587\u4EF6\u5939\u7684\u8BDD\uFF0C\u7528\u300C\u626B\u63CF\u6587\u4EF6\u5939\u300D\u8865\u5EFA\u3002`
    });
    const actions = empty.createDiv({ cls: "pd-mgr-empty-actions" });
    this.actionButton(actions, "\u5BFC\u5165 PDF", "file-plus", () => void pickAndEnqueue(this.plugin));
    this.plainButton(actions, "\u626B\u63CF\u6587\u4EF6\u5939", "folder-search", () => runScan(this.plugin));
  }
  renderEmptyGroup() {
    const empty = this.listEl.createDiv({ cls: "pd-mgr-empty" });
    (0, import_obsidian12.setIcon)(empty.createDiv({ cls: "pd-mgr-empty-icon" }), "folder-open");
    empty.createDiv({ cls: "pd-mgr-empty-title", text: this.group === "" ? "\u6240\u6709\u8BBA\u6587\u90FD\u5DF2\u5206\u7EC4" : "\u8FD9\u4E2A\u5206\u7EC4\u8FD8\u662F\u7A7A\u7684" });
    const target = `\u300C${this.group}\u300D`;
    empty.createDiv({
      cls: "pd-mgr-empty-body",
      text: this.group === "" ? "\u65B0\u5BFC\u5165\u7684\u8BBA\u6587\u4F1A\u5148\u51FA\u73B0\u5728\u8FD9\u91CC\u3002" : this.readOnly ? `\u56DE\u5230\u300C\u5168\u90E8\u300D\uFF0C\u8F7B\u70B9\u8BBA\u6587\u884C\u5C3E\u7684\u300C\u2026\u300D\uFF0C\u5728\u83DC\u5355\u91CC\u628A\u5B83\u79FB\u5230${target}\u3002` : `\u56DE\u5230\u300C\u5168\u90E8\u300D\uFF0C\u628A\u8BBA\u6587\u62D6\u5230\u4E0A\u9762\u7684\u5206\u7EC4\u6807\u7B7E\u4E0A\uFF0C\u6216\u5728\u884C\u5C3E\u300C\u2026\u300D\u91CC\u628A\u5B83\u79FB\u5230${target}\u3002`
    });
    const actions = empty.createDiv({ cls: "pd-mgr-empty-actions" });
    this.plainButton(actions, "\u67E5\u770B\u5168\u90E8", "library", () => this.selectGroup(null));
  }
  renderEmptyFilter() {
    const empty = this.listEl.createDiv({ cls: "pd-mgr-empty" });
    (0, import_obsidian12.setIcon)(empty.createDiv({ cls: "pd-mgr-empty-icon" }), "search-x");
    empty.createDiv({ cls: "pd-mgr-empty-title", text: "\u6CA1\u6709\u5339\u914D\u7684\u8BBA\u6587" });
    empty.createDiv({ cls: "pd-mgr-empty-body", text: "\u6362\u4E2A\u5173\u952E\u8BCD\u8BD5\u8BD5\u3002" });
    const actions = empty.createDiv({ cls: "pd-mgr-empty-actions" });
    this.plainButton(actions, "\u6E05\u9664\u641C\u7D22", "rotate-ccw", () => this.clearSearch());
  }
  // ── 行 ──────────────────────────────────────────────────────────────
  /** 一行：[选择模式的勾选圈] 主体（标题衬线最多两行 + 「作者 · 发表于 · 年 · 分组」）| 产物词 | 加入日期 | 「…」。
      桌面与触屏同一份 DOM，差别全在 CSS（触屏字号、「…」常显、手机收起右侧两格）。 */
  renderRow(row, parent) {
    const selected = this.selected.has(row.path);
    const el = parent.createDiv({
      cls: `pd-mgr-row${selected ? " is-selected" : ""}`,
      attr: { role: "listitem" }
    });
    if (!this.readOnly) {
      el.setAttribute("draggable", "true");
      el.addEventListener("dragstart", (ev) => {
        if (!ev.dataTransfer) return;
        ev.dataTransfer.setData(DRAG_MIME, row.path);
        ev.dataTransfer.setData("text/plain", row.title);
        ev.dataTransfer.effectAllowed = "move";
        el.addClass("is-dragging");
        this.contentEl.addClass("is-dragging-row");
      });
      el.addEventListener("dragend", () => {
        el.removeClass("is-dragging");
        this.contentEl.removeClass("is-dragging-row");
      });
    }
    if (!this.readOnly) {
      const check = el.createSpan({
        cls: "pd-mgr-check",
        attr: { role: "checkbox", "aria-checked": String(selected), "aria-label": `\u52FE\u9009 ${row.title}`, "aria-hidden": String(!this.selecting) }
      });
      if (selected) (0, import_obsidian12.setIcon)(check, "check");
    }
    const bits = [];
    if (row.authorLabel !== "") bits.push(row.authorLabel);
    if (row.venue !== "") bits.push(row.venue);
    if (row.year !== null) bits.push(String(row.year));
    const groupBit = this.group === null && row.group !== "" ? row.group : "";
    const main = el.createDiv({
      cls: "pd-mgr-row-main",
      attr: { role: "button", tabindex: "0", "aria-label": [.../* @__PURE__ */ new Set([row.displayTitle, row.title]), ...bits, groupBit, artsSummary(row.badges)].filter((s) => s !== "").join("\uFF0C") }
    });
    main.createDiv({ cls: "pd-mgr-row-title", text: row.displayTitle });
    if (row.shortTitle !== "" && row.shortTitle !== row.title) {
      main.createDiv({ cls: "pd-mgr-row-full-title", text: row.title, attr: { title: row.title } });
    }
    const meta = main.createDiv({ cls: "pd-mgr-row-meta" });
    const metaBits = bits.length > 0 ? bits : ["\u8FD8\u6CA1\u8865\u53D1\u8868\u4FE1\u606F"];
    metaBits.forEach((text, i) => {
      if (i > 0) meta.createSpan({ cls: "pd-mgr-row-sep", text: "\xB7" });
      meta.createSpan({ text });
    });
    if (groupBit !== "") {
      meta.createSpan({ cls: "pd-mgr-row-sep", text: "\xB7" });
      meta.createSpan({ cls: "pd-mgr-row-group", text: groupBit });
    }
    const arts = el.createDiv({ cls: "pd-mgr-row-arts", attr: { "aria-hidden": "true" } });
    const have = ARTS.filter((a) => row.badges[a.field]);
    have.forEach((a, i) => {
      if (i > 0) arts.createSpan({ cls: "pd-mgr-row-sep", text: "\xB7" });
      const span = arts.createSpan({ text: a.name });
      if (a.field === "translated" && row.badges.legacyTranslation) span.setAttribute("title", "\u8BD1\u6587\u5728\u65E7\u7684\u72EC\u7ACB\u8BD1\u6587\u7B14\u8BB0\u91CC");
    });
    el.createDiv({ cls: "pd-mgr-row-date", text: row.added === "" ? "" : row.added.slice(5) }).setAttribute("title", row.added);
    const more = el.createEl("button", {
      cls: "pd-mgr-more",
      attr: { type: "button", "aria-label": `\u66F4\u591A\u64CD\u4F5C\uFF1A${row.title}` }
    });
    (0, import_obsidian12.setIcon)(more, "ellipsis");
    more.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this.showRowMenu(row, ev);
    });
    const activate = (ev) => {
      const wantSelect = this.selecting || ev instanceof MouseEvent && (ev.metaKey || ev.ctrlKey);
      if (wantSelect && !this.readOnly) {
        if (!this.selecting) this.setSelecting(true);
        const fresh = this.listEl.querySelector(`.pd-mgr-row[data-path="${CSS.escape(row.path)}"]`) ?? el;
        this.toggleSelect(row, fresh);
        return;
      }
      void this.openRow(row);
    };
    el.setAttribute("data-path", row.path);
    el.addEventListener("click", (ev) => {
      const target = ev.target;
      if (target?.closest(".pd-mgr-more")) return;
      activate(ev);
    });
    main.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      activate(ev);
    });
    el.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      this.showRowMenu(row, ev);
    });
  }
  // ── 打开与行菜单 ───────────────────────────────────────────────────
  async openRow(row) {
    const file = this.fileFor(row);
    if (!file) {
      new import_obsidian12.Notice(`\u627E\u4E0D\u5230\u6587\u4EF6\uFF1A${row.path}`);
      return;
    }
    await this.app.workspace.getLeaf("tab").openFile(file);
  }
  // ── 行菜单 ──────────────────────────────────────────────────────────
  showRowMenu(row, ev) {
    const file = this.fileFor(row);
    if (!file) {
      new import_obsidian12.Notice("\u7B14\u8BB0\u5C1A\u672A\u540C\u6B65\u5230\u8FD9\u53F0\u8BBE\u5907");
      return;
    }
    const pdf = row.pdfPath ? this.app.vault.getAbstractFileByPath(row.pdfPath) : null;
    const pdfFile = pdf instanceof import_obsidian12.TFile ? pdf : null;
    const fromContextMenu = ev.type === "contextmenu";
    const menu = new import_obsidian12.Menu();
    if (this.phone) menu.addItem((i) => i.setTitle(row.title).setIsLabel(true));
    if (pdfFile) {
      menu.addItem(
        (i) => i.setTitle("\u6253\u5F00 PDF").setIcon("file-text").onClick(() => void this.app.workspace.getLeaf("tab").openFile(pdfFile))
      );
    } else if (!fromContextMenu) {
      menu.addItem(
        (i) => i.setTitle(row.pdfPath ? "\u6253\u5F00 PDF\uFF08\u5C1A\u672A\u540C\u6B65\u5230\u8FD9\u53F0\u8BBE\u5907\uFF09" : "\u6253\u5F00 PDF\uFF08\u8FD9\u7BC7\u6CA1\u6709 PDF\uFF09").setIcon("file-text").setDisabled(true)
      );
    }
    if (!this.readOnly) {
      menu.addItem((i) => i.setTitle("\u7F16\u8F91\u7B80\u79F0\u2026").setIcon("pencil").onClick(() => {
        new ShortTitleModal(this.app, row.title, row.shortTitle, async (value) => {
          await this.plugin.notes.setFrontmatter(file, { short_title: value || null });
          this.refresh();
        }).open();
      }));
      menu.addItem(
        (i) => i.setTitle("\u751F\u6210\u5904\u7406\u6307\u4EE4\uFF08\u672C\u7BC7\uFF09").setIcon("clipboard-list").onClick(() => void generateInstructions(this.plugin, [file]))
      );
      menu.addItem(
        (i) => i.setTitle("\u91CD\u65B0\u62BD\u53D6\u8D44\u6599").setIcon("refresh-cw").onClick(() => runReextractForFile(this.plugin, file))
      );
    }
    menu.addSeparator();
    const groups = this.groups();
    if (this.phone && groups.length > 2) {
      menu.addItem(
        (i) => i.setTitle("\u79FB\u5230\u5206\u7EC4\u2026").setIcon("folder").onClick(() => {
          window.setTimeout(() => this.showMoveMenu(row, file, ev), 0);
        })
      );
    } else {
      this.addGroupItems(menu, row, file, groups);
    }
    if (row.group !== "") {
      menu.addItem(
        (i) => i.setTitle("\u79FB\u51FA\u5206\u7EC4").setIcon("folder-minus").onClick(() => void this.setGroup(file, ""))
      );
    }
    if (!(this.phone && groups.length > 2)) {
      menu.addItem(
        (i) => i.setTitle("\u65B0\u5EFA\u5206\u7EC4\u5E76\u79FB\u5165\u2026").setIcon("folder-plus").onClick(() => this.promptNewGroup((name) => void this.setGroup(file, name)))
      );
    }
    if (!this.readOnly && row.group !== "") {
      menu.addSeparator();
      const group = row.group;
      if (this.phone) {
        menu.addItem(
          (i) => i.setTitle("\u79FB\u5230\u7CFB\u5217\u2026").setIcon("list").onClick(() => {
            window.setTimeout(() => {
              const sub = new import_obsidian12.Menu();
              sub.addItem((x) => x.setTitle(`\u300C${row.displayTitle}\u300D\u79FB\u5230`).setIsLabel(true));
              this.addSeriesItems(sub, group, row.series, (series) => void this.setSeries(file, series));
              sub.showAtMouseEvent(ev);
            }, 0);
          })
        );
      } else {
        this.addSeriesItems(menu, group, row.series, (series) => void this.setSeries(file, series));
      }
    }
    if (!this.readOnly) {
      menu.addSeparator();
      menu.addItem(
        (i) => i.setTitle("\u5728 Finder \u4E2D\u663E\u793A").setIcon("folder-open").onClick(() => this.reveal(pdfFile ?? file))
      );
      menu.addSeparator();
      menu.addItem((i) => i.setTitle("\u5220\u9664\u8BBA\u6587\u2026").setIcon("trash-2").onClick(() => this.confirmTrash(row, file)));
    }
    menu.showAtMouseEvent(ev);
  }
  /** 「移到「X」」一组：当前所在组用尾部勾号标出并禁用（这是动作不是选择器，已在的组不能再移）。 */
  addGroupItems(menu, row, file, groups) {
    for (const name of groups) {
      const on = row.group === name;
      menu.addItem(
        (i) => i.setTitle(`\u79FB\u5230\u300C${name}\u300D`).setIcon("folder").setChecked(on).setDisabled(on).onClick(() => void this.setGroup(file, name))
      );
    }
  }
  /** iPhone 两步移组的第二张菜单：全部分组 + 新建。 */
  showMoveMenu(row, file, ev) {
    const menu = new import_obsidian12.Menu();
    menu.addItem((i) => i.setTitle(`\u79FB\u52A8\u300C${row.title}\u300D\u5230`).setIsLabel(true));
    this.addGroupItems(menu, row, file, this.groups());
    menu.addSeparator();
    menu.addItem(
      (i) => i.setTitle("\u65B0\u5EFA\u5206\u7EC4\u5E76\u79FB\u5165\u2026").setIcon("folder-plus").onClick(() => this.promptNewGroup((name) => void this.setGroup(file, name)))
    );
    menu.showAtMouseEvent(ev);
  }
  /** 有 PDF 就定位 PDF，否则定位笔记本身。 */
  reveal(file) {
    const base = this.plugin.vaultPath;
    if (base === "") {
      new import_obsidian12.Notice("\u62FF\u4E0D\u5230\u5E93\u7684\u7EDD\u5BF9\u8DEF\u5F84\uFF0C\u6CA1\u6CD5\u5728 Finder \u91CC\u5B9A\u4F4D\u3002");
      return;
    }
    if (!revealInFinder(`${base}/${file.path}`)) {
      new import_obsidian12.Notice("\u62FF\u4E0D\u5230 Electron shell\uFF0C\u6CA1\u6CD5\u5728 Finder \u91CC\u5B9A\u4F4D\u3002");
    }
  }
  // ── 任务行（并行时可能同时有多项在跑）─────────────────────────────
  renderTasks() {
    const snapshot = this.plugin.jobs.snapshot();
    this.tasksEl.empty();
    this.elapsed = [];
    if (snapshot.running.length === 0 && snapshot.queued.length === 0) {
      this.tasksEl.hide();
      return;
    }
    this.tasksEl.show();
    for (const running of snapshot.running) {
      const item = this.taskRow(running.key, running.title, true);
      item.body.createSpan({
        cls: "pd-mgr-task-step",
        text: running.step === "" ? "\u51C6\u5907\u4E2D\u2026" : running.step
      });
      const startedAt = running.startedAt ?? Date.now();
      const timeEl = item.body.createSpan({
        cls: "pd-mgr-task-time",
        text: formatElapsed(Date.now() - startedAt)
      });
      this.elapsed.push({ el: timeEl, from: startedAt });
    }
    for (const queued of snapshot.queued) {
      const item = this.taskRow(queued.key, queued.title, false);
      item.body.createSpan({ cls: "pd-mgr-task-step", text: "\u6392\u961F\u4E2D" });
    }
  }
  taskRow(key, title, running) {
    const el = this.tasksEl.createDiv({ cls: `pd-mgr-task${running ? " is-running" : ""}` });
    const dot = el.createSpan({ cls: "pd-mgr-task-dot" });
    (0, import_obsidian12.setIcon)(dot, running ? "loader" : "clock");
    el.createSpan({ cls: "pd-mgr-task-title", text: title });
    const body = el.createSpan({ cls: "pd-mgr-task-body" });
    const cancel = el.createEl("button", {
      cls: "pd-mgr-task-cancel",
      attr: { type: "button", "aria-label": `\u53D6\u6D88\u300C${title}\u300D` }
    });
    (0, import_obsidian12.setIcon)(cancel, "x");
    cancel.addEventListener("click", () => {
      if (!this.plugin.jobs.cancelJob(key)) new import_obsidian12.Notice("\u8FD9\u9879\u4EFB\u52A1\u5DF2\u7ECF\u7ED3\u675F\u4E86\u3002");
    });
    return { body };
  }
  /** 只改耗时文本节点，避免每秒重画整条任务栏（重画会打断鼠标悬停）。 */
  tickElapsed() {
    for (const item of this.elapsed) item.el.setText(formatElapsed(Date.now() - item.from));
  }
};

// src/core/desk-icons.ts
var import_obsidian13 = require("obsidian");
var ACC_LINE = 'style="stroke:var(--color-accent)"';
var DESK = '<path d="M2.5 21h19"/>';
var GLYPHS = {
  /* paper-desk「打开论文管理」：一叠论文，正文行上色 */
  "papers": `<path d="M5.5 14V5a2 2 0 0 1 2-2h6.5"/><rect x="9" y="6" width="10" height="11" rx="2"/><path d="M12 10h4M12 13.2h2.5" ${ACC_LINE}/>`
};
var deskId = (name) => "desk-" + name;
var registered = false;
var registerDeskIcons = () => {
  if (registered) return;
  registered = true;
  for (const [name, body] of Object.entries(GLYPHS)) {
    (0, import_obsidian13.addIcon)(deskId(name), `<g transform="scale(${(100 / 24).toFixed(4)})" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}${DESK}</g>`);
  }
};

// src/features/manager.ts
function registerManager(plugin) {
  plugin.registerView(MANAGER_VIEW_TYPE, (leaf) => {
    logInfo("manager", "\u89C6\u56FE\u5DE5\u5382\u88AB\u8C03\u7528");
    try {
      return new ManagerView(leaf, plugin);
    } catch (e) {
      logError("manager", "ManagerView \u6784\u9020\u5931\u8D25", e);
      throw e;
    }
  });
  plugin.addCommand({
    id: "open-manager",
    name: "\u6253\u5F00\u8BBA\u6587\u7BA1\u7406",
    callback: () => {
      void activateManagerView(plugin, "command");
    }
  });
  plugin.addRibbonIcon(deskId("papers"), "\u6253\u5F00\u8BBA\u6587\u7BA1\u7406", () => {
    void activateManagerView(plugin, "ribbon");
  });
}
async function activateManagerView(plugin, via) {
  const { workspace } = plugin.app;
  try {
    const existing = workspace.getLeavesOfType(MANAGER_VIEW_TYPE)[0] ?? null;
    logInfo("manager", "\u6253\u5F00\u8BBA\u6587\u7BA1\u7406\uFF1A\u5F00\u59CB", { via, existing: existing !== null, layoutReady: workspace.layoutReady });
    if (existing) {
      await workspace.revealLeaf(existing);
      logInfo("manager", "\u6253\u5F00\u8BBA\u6587\u7BA1\u7406\uFF1A\u5DF2\u805A\u7126\u65E2\u6709\u53F6\u5B50");
      return;
    }
    const leaf = workspace.getLeaf("tab");
    logInfo("manager", "\u6253\u5F00\u8BBA\u6587\u7BA1\u7406\uFF1A\u5DF2\u5EFA\u53F6\u5B50", { parent: leaf.parent?.constructor?.name ?? null });
    await leaf.setViewState({ type: MANAGER_VIEW_TYPE, active: true });
    logInfo("manager", "\u6253\u5F00\u8BBA\u6587\u7BA1\u7406\uFF1AsetViewState \u5B8C\u6210", { viewType: leaf.view?.getViewType?.() ?? null });
    await workspace.revealLeaf(leaf);
    logInfo("manager", "\u6253\u5F00\u8BBA\u6587\u7BA1\u7406\uFF1A\u5B8C\u6210");
  } catch (e) {
    logError("manager", "\u6253\u5F00\u8BBA\u6587\u7BA1\u7406\u5931\u8D25", e, { via });
    const msg = e instanceof Error ? e.message : String(e);
    new import_obsidian14.Notice(`\u8BBA\u6587\u7BA1\u7406\u6253\u5F00\u5931\u8D25\uFF1A${msg}
\u8BE6\u60C5\u89C1\u65E5\u5FD7 ~/.cache/paper-desk/paper-desk.log`, 12e3);
  }
}

// src/features/index.ts
function registerFeatures(plugin) {
  if (import_obsidian15.Platform.isMobile) {
    registerManager(plugin);
    return;
  }
  registerImport(plugin);
  registerScan(plugin);
  registerMaterial(plugin);
  registerManager(plugin);
  registerSelfCheck(plugin);
}

// src/plugin.ts
var PaperDeskPlugin = class extends import_obsidian16.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
  }
  async onload() {
    registerDeskIcons();
    await this.loadSettings();
    initLog(this.manifest.version, { vault: this.vaultPath });
    this.registerDomEvent(window, "unhandledrejection", (e) => {
      const reason = e.reason;
      const text = reason instanceof Error ? reason.stack ?? reason.message : String(reason);
      if (typeof text === "string" && text.includes("paper-desk")) {
        logError("window", "\u672A\u6355\u83B7\u7684 Promise \u62D2\u7EDD", reason);
      }
    });
    this.notes = new NotesService(this.app, () => ({
      notesFolder: this.settings.notesFolder,
      templatePath: this.settings.templatePath
    }));
    this.jobs = new JobQueue(this, () => 1);
    this.addSettingTab(new PaperDeskSettingTab(this.app, this));
    registerFeatures(this);
    if (!import_obsidian16.Platform.isMobile) this.addCommand({
      id: "cancel-all",
      name: "\u53D6\u6D88\u5168\u90E8 Paper Desk \u4EFB\u52A1",
      callback: () => {
        if (this.jobs.size === 0) {
          new import_obsidian16.Notice("\u5F53\u524D\u6CA1\u6709\u6B63\u5728\u8DD1\u7684 Paper Desk \u4EFB\u52A1\u3002");
          return;
        }
        this.jobs.cancelAllJobs();
      }
    });
    console.log("[paper-desk] \u5DF2\u52A0\u8F7D v" + this.manifest.version + "\uFF0C\u65E5\u5FD7\uFF1A" + logFilePath());
    logInfo("session", "\u547D\u4EE4\u5DF2\u6CE8\u518C", { log: logFilePath() });
  }
  onunload() {
    this.jobs?.dispose();
    shutdownLog();
  }
  async loadSettings() {
    const stored = await this.loadData();
    this.settings = { ...DEFAULT_SETTINGS, ...stored ?? {} };
    for (const stale of ["pdfFolder", "attachmentsFolder"]) {
      if (stale in this.settings) {
        delete this.settings[stale];
      }
    }
    if (!Array.isArray(this.settings.lastTasks)) this.settings.lastTasks = [...DEFAULT_SETTINGS.lastTasks];
    if (!Array.isArray(this.settings.groups)) this.settings.groups = [];
    if (!this.settings.series || typeof this.settings.series !== "object" || Array.isArray(this.settings.series)) this.settings.series = {};
    if (typeof this.settings.imageScale !== "number" || this.settings.imageScale < 3) {
      this.settings.imageScale = DEFAULT_SETTINGS.imageScale;
      await this.saveData(this.settings);
    }
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  /** 库根绝对路径，Finder 定位与图片路径用它。 */
  get vaultPath() {
    return vaultBasePath(this.app);
  }
};

// src/main.ts
var main_default = PaperDeskPlugin;
