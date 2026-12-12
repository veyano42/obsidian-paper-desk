/* 桌面专有模块的惰性 require。
   0.11.0 起插件也装在手机上（只读浏览），所以更不能在模块顶层 import node 内置模块：
   顶层 import 会在插件加载时就求值，一旦环境不对整个插件直接挂掉，
   惰性拿则可以在调用点给出中文提示。 */

import type * as NodeChildProcess from "node:child_process";
import type * as NodeFs from "node:fs";
import type * as NodeOs from "node:os";
import type * as NodePath from "node:path";
import type { App } from "obsidian";

export interface DesktopModules {
  fs: typeof NodeFs;
  path: typeof NodePath;
  os: typeof NodeOs;
  childProcess: typeof NodeChildProcess;
}

let cached: DesktopModules | null | undefined;

type Requirer = (id: string) => unknown;

/**
 * 找一个能拿到 node 内置模块的入口。
 * - Obsidian 渲染进程（CJS 打包产物）：全局 `require`
 * - 某些环境把它挂在 window 上
 * - node ESM（测试与 harness 直接 import 本文件时）：`process.getBuiltinModule`
 */
function findRequire(): Requirer | null {
  if (typeof require === "function") return require as Requirer;
  const w = typeof window !== "undefined" ? (window as unknown as { require?: Requirer }) : undefined;
  if (w && typeof w.require === "function") return w.require;
  // 手机端 WebView 没有全局 process，先 typeof 再取
  if (typeof process === "undefined") return null;
  const p = process as unknown as { getBuiltinModule?: Requirer };
  if (typeof p.getBuiltinModule === "function") return (id: string) => p.getBuiltinModule!(id);
  return null;
}

export function desktopModules(): DesktopModules | null {
  if (cached !== undefined) return cached;
  try {
    const req = findRequire();
    if (!req) throw new Error("no require");
    const mods = {
      fs: req("fs") as typeof NodeFs,
      path: req("path") as typeof NodePath,
      os: req("os") as typeof NodeOs,
      childProcess: req("child_process") as typeof NodeChildProcess,
    };
    // 手机端 Obsidian 注入的 require 对 node 内置模块可能不抛错而是返回空，
    // 这里一并当成「没有桌面模块」，后面 log / 导入的调用点才会正确降级
    if (!mods.fs || !mods.path || typeof mods.fs.appendFileSync !== "function") {
      throw new Error("node builtins unavailable");
    }
    cached = mods;
  } catch (e) {
    console.warn("[paper-desk] 桌面模块不可用", e);
    cached = null;
  }
  return cached;
}

/** 拿不到就抛中文错误，调用点直接把 message 塞进 Notice。 */
export function requireDesktop(): DesktopModules {
  const m = desktopModules();
  if (!m) throw new Error("Paper Desk 只能在桌面端运行（需要 Node 子进程与文件系统）。");
  return m;
}

/**
 * 运行时拿 Obsidian API 模块（只有惰性用到 `loadPdfJs` 这类运行期 API 时才需要）。
 *
 * **绝对不要写 `await import("obsidian")`。** Obsidian 1.12.7 加载插件的方式是
 * `window.eval("(function anonymous(require,module,exports){" + main.js + "})")`，
 * `require` 是注入进来的函数参数；而 `import()` 是浏览器原生动态导入，
 * 会拿文档 URL（app://obsidian.md/…）去解析裸说明符，必然抛
 * `TypeError: Failed to resolve module specifier 'obsidian'`。
 * 顶层 `import ... from "obsidian"` 被 esbuild 编成 `require("obsidian")`，所以没事；
 * 动态 import 被 esbuild 原样保留，一进 Obsidian 就炸——0.1.0 的导入功能就死在这里。
 *
 * 这里不能改成顶层静态 import：`src/services/pdf.ts` 要能被 node 测试直接加载，
 * 而 npm 上的 `obsidian` 包只有类型声明（`"main": ""`），运行期解析不出东西。
 */
export function requireObsidian(): Record<string, unknown> {
  const req = findRequire();
  if (!req) throw new Error("拿不到 Obsidian API 模块（当前不是 Obsidian 渲染进程）。");
  const mod = req("obsidian");
  if (!mod || typeof mod !== "object") {
    throw new Error("拿不到 Obsidian API 模块（require(\"obsidian\") 返回空）。");
  }
  return mod as Record<string, unknown>;
}

/** 库根的绝对路径（用于把库内相对路径换成给子进程用的绝对路径） */
export function vaultBasePath(app: App): string {
  const adapter = app.vault.adapter as unknown as {
    getBasePath?: () => string;
    basePath?: string;
  };
  if (typeof adapter.getBasePath === "function") return adapter.getBasePath();
  return adapter.basePath ?? "";
}

// ── Electron 文件选择器（F1 导入论文 PDF） ──────────────────────────────

export interface OpenDialogFilter {
  name: string;
  extensions: string[];
}

export interface OpenDialogOptions {
  title?: string;
  buttonLabel?: string;
  /** "openFile" | "multiSelections" 等 */
  properties?: string[];
  filters?: OpenDialogFilter[];
  defaultPath?: string;
}

export interface OpenDialogResult {
  canceled: boolean;
  filePaths: string[];
}

export interface ElectronDialog {
  showOpenDialog(options: OpenDialogOptions): Promise<OpenDialogResult>;
  /** 走通的是哪条路，自检与日志里显示 */
  via: string;
}

interface RawDialog {
  showOpenDialog(...args: unknown[]): unknown;
}

/** 依次尝试的三条路；顺序按「在 Obsidian 1.12.7 里实测能拿到」排。 */
function dialogCandidates(req: Requirer): { via: string; dialog: RawDialog; parent: unknown }[] {
  const found: { via: string; dialog: RawDialog; parent: unknown }[] = [];
  const push = (via: string, dialog: unknown, parent: unknown): void => {
    const d = dialog as RawDialog | undefined;
    if (d && typeof d.showOpenDialog === "function") found.push({ via, dialog: d, parent });
  };

  // 1) @electron/remote
  try {
    const remote = req("@electron/remote") as
      | { dialog?: unknown; getCurrentWindow?: () => unknown }
      | null;
    let parent: unknown = null;
    try {
      parent = typeof remote?.getCurrentWindow === "function" ? remote.getCurrentWindow() : null;
    } catch {
      /* 拿不到窗口就不传，退化成非模态对话框 */
    }
    push("@electron/remote", remote?.dialog, parent);
  } catch {
    /* 没有 @electron/remote */
  }

  // 2) 老版本把 remote 挂在主模块上（Electron 14 之前）
  try {
    const electron = req("electron") as
      | { remote?: { dialog?: unknown; getCurrentWindow?: () => unknown }; dialog?: unknown }
      | null;
    let parent: unknown = null;
    try {
      parent = typeof electron?.remote?.getCurrentWindow === "function"
        ? electron.remote.getCurrentWindow()
        : null;
    } catch {
      /* 同上 */
    }
    push("electron.remote", electron?.remote?.dialog, parent);
    // 3) 万一插件代码跑在主进程上下文里
    push("electron.dialog", electron?.dialog, null);
  } catch {
    /* 不是 Electron 环境 */
  }

  return found;
}

/**
 * 渲染进程里的 Electron dialog。
 *
 * 两处细节值得记住：
 * - **优先 `@electron/remote`**。Electron 14 之后 `remote` 已从主模块移走，
 *   `require("electron").remote` 在 Electron 39 上是 undefined；渲染进程的 electron
 *   模块也不导出 `dialog`。真正能用的只有 `require("@electron/remote").dialog`。
 * - **要传父窗口**。`showOpenDialog(browserWindow, options)` 在 macOS 上会挂成窗口的
 *   sheet；不传虽然也能弹，但那是个独立的非模态面板，可能出现在 Obsidian 窗口后面，
 *   用户会以为「命令点了没反应」。拿不到窗口时才退化成不传。
 *
 * 三条路都拿不到就返回 null（调用方给 Notice）。
 */
export function electronDialog(): ElectronDialog | null {
  try {
    const req = findRequire();
    if (!req) return null;
    const candidate = dialogCandidates(req)[0];
    if (!candidate) return null;
    const { via, dialog, parent } = candidate;
    return {
      via,
      async showOpenDialog(options: OpenDialogOptions): Promise<OpenDialogResult> {
        const raw = parent
          ? await dialog.showOpenDialog(parent, options)
          : await dialog.showOpenDialog(options);
        return normalizeOpenDialogResult(raw);
      },
    };
  } catch (e) {
    console.warn("[paper-desk] 拿不到 Electron dialog", e);
    return null;
  }
}

/** Electron 老接口回调式返回的是 `string[] | undefined`，新接口是 `{ canceled, filePaths }`。 */
export function normalizeOpenDialogResult(raw: unknown): OpenDialogResult {
  if (Array.isArray(raw)) return { canceled: raw.length === 0, filePaths: raw.map(String) };
  const o = (raw ?? {}) as { canceled?: unknown; filePaths?: unknown };
  const filePaths = Array.isArray(o.filePaths) ? o.filePaths.map(String) : [];
  return { canceled: o.canceled === true || filePaths.length === 0, filePaths };
}

// ── 在 Finder 中显示（管理界面的行菜单） ────────────────────

interface ElectronShell {
  showItemInFolder(fullPath: string): void;
}

/**
 * 在系统文件管理器里选中某个文件。
 *
 * `shell` 和 `dialog` 不一样：它在渲染进程的 `electron` 模块上就有（不需要 remote），
 * 所以先试 `require("electron").shell`，拿不到再退到 `@electron/remote`。
 * 成功返回 true；拿不到 shell 时返回 false，调用方给 Notice，不抛异常。
 */
export function revealInFinder(fullPath: string): boolean {
  try {
    const req = findRequire();
    if (!req) return false;
    const fromElectron = (req("electron") as { shell?: ElectronShell } | null)?.shell;
    const shell =
      fromElectron && typeof fromElectron.showItemInFolder === "function"
        ? fromElectron
        : (req("@electron/remote") as { shell?: ElectronShell } | null)?.shell;
    if (!shell || typeof shell.showItemInFolder !== "function") return false;
    shell.showItemInFolder(fullPath);
    return true;
  } catch (e) {
    console.warn("[paper-desk] 在 Finder 中显示失败", e);
    return false;
  }
}

/** 当前用户家目录；拿不到时退回环境变量。 */
export function homeDir(): string {
  const m = desktopModules();
  if (m) return m.os.homedir();
  return typeof process !== "undefined" ? (process.env.HOME ?? "") : "";
}

/** `~/.cache/paper-desk/<sub>`：大文件、会话副本一律放这里，不进库。 */
export function cacheDir(...sub: string[]): string {
  const { path } = requireDesktop();
  return path.join(homeDir(), ".cache", "paper-desk", ...sub);
}

/** 建一个进程级临时目录，调用方负责删。 */
export function makeTempDir(prefix = "paper-desk-"): string {
  const { fs, os, path } = requireDesktop();
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function removeDirQuietly(dir: string): void {
  const m = desktopModules();
  if (!m) return;
  try {
    m.fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* 忽略 */
  }
}
