/* 落盘日志：`~/.cache/paper-desk/paper-desk.log`（追加，超过 2MB 轮转一次到 .log.1）。

   为什么要有它：插件跑在 Obsidian 渲染进程里，出问题时用户看到的只有一条 Notice，
   开发者控制台的 console 又不会留存。任务的开始/结束/失败（含 error.stack 与 stderr 尾部）、
   codex 的调用参数、PDF 抽取统计全部写进这个文件，出事之后 `tail` 一眼就能看到。

   两条纪律：
   - **prompt 全文永不落盘**（只记字符数）。论文正文是用户资料，日志是排查工具，不是备份。
   - 日志自己出任何问题都只 console.warn，绝不因为写不了日志而影响功能。 */

import {
  LOG_MAX_BYTES,
  describeExecCall,
  describePdfExtract,
  formatError,
  formatLogLine,
  shouldRotate,
} from "../core/log-format.ts";
import type { ExecCallDescription, LogLevel, PdfExtractStats } from "../core/log-format.ts";
import { desktopModules, homeDir } from "./desktop.ts";

export { LOG_HINT, formatError, tailText, withLogHint } from "../core/log-format.ts";

/** 默认关着：node 测试直接 import services/pdf.ts 时不该往用户家目录写东西。 */
let enabled = false;
let warned = false;

/** `~/.cache/paper-desk/paper-desk.log`；拿不到桌面模块时返回空串。 */
export function logFilePath(): string {
  const m = desktopModules();
  if (!m) return "";
  return m.path.join(homeDir(), ".cache", "paper-desk", "paper-desk.log");
}

/** 轮转后的旧文件路径。 */
export function rotatedLogPath(): string {
  const p = logFilePath();
  return p === "" ? "" : p + ".1";
}

/** 插件 onload 调一次：打开日志并写一条会话头。 */
export function initLog(version: string, extra?: Record<string, unknown>): void {
  enabled = true;
  warned = false;
  write("info", "session", `Paper Desk v${version} 已加载`, {
    log: logFilePath(),
    ...(extra ?? {}),
  });
}

/** 插件 onunload 调一次。 */
export function shutdownLog(): void {
  if (enabled) write("info", "session", "Paper Desk 已卸载");
  enabled = false;
}

/** 日志是否已打开（自检里显示用）。 */
export function logEnabled(): boolean {
  return enabled;
}

function rotateIfNeeded(fs: typeof import("node:fs"), file: string): void {
  try {
    const st = fs.statSync(file);
    if (!shouldRotate(st.size, LOG_MAX_BYTES)) return;
    fs.rmSync(file + ".1", { force: true });
    fs.renameSync(file, file + ".1");
  } catch {
    /* 文件还不存在，或者轮转失败——都不该挡住这次写入 */
  }
}

function write(level: LogLevel, scope: string, message: string, fields?: Record<string, unknown>): void {
  if (!enabled) return;
  const m = desktopModules();
  if (!m) return;
  const file = logFilePath();
  if (file === "") return;
  try {
    m.fs.mkdirSync(m.path.dirname(file), { recursive: true });
    rotateIfNeeded(m.fs, file);
    m.fs.appendFileSync(file, formatLogLine({ time: new Date(), level, scope, message, fields }) + "\n", "utf8");
  } catch (e) {
    // 写不了日志不是功能故障，提醒一次就闭嘴，别把控制台刷屏
    if (!warned) {
      warned = true;
      console.warn("[paper-desk] 日志写入失败，后续不再提示", e);
    }
  }
}

/** 普通信息。 */
export function logInfo(scope: string, message: string, fields?: Record<string, unknown>): void {
  write("info", scope, message, fields);
}

/** 警告（可继续，但值得注意）。 */
export function logWarn(scope: string, message: string, fields?: Record<string, unknown>): void {
  write("warn", scope, message, fields);
}

/** 失败：错误对象会展开成 `名字: 消息` + 栈尾。 */
export function logError(scope: string, message: string, err: unknown, fields?: Record<string, unknown>): void {
  write("error", scope, message, { ...(fields ?? {}), error: formatError(err) });
}

/** 一次 codex 调用的参数（不含 prompt 全文，只记长度）。 */
export function logExecCall(o: ExecCallDescription): void {
  write("info", "codex-exec", "调用 codex", describeExecCall(o));
}

/** 一次 codex 调用的结果。 */
export function logExecResult(fields: Record<string, unknown>): void {
  write("info", "codex-exec", "codex 返回", fields);
}

/** PDF 抽取统计。 */
export function logPdfExtract(stats: PdfExtractStats): void {
  write("info", "pdf", "抽取完成", describePdfExtract(stats));
}
