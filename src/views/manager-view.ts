/* 论文管理界面：主区域 ItemView，一页管完整个论文文件夹。

   一个滚动容器里居中一列，上限 1000（0.18.3；Obsidian「可读行宽」关掉则铺满。0.18.1 起没有内栏——Obsidian 的文件树已经在最左，再画一条就是双侧栏）——
   页眉（标题跟分组走 + 一句统计 + 搜索 / 排序 / 更多三枚图标钮 + 墨色的「导入 PDF」）、
   分组标签行（全部 / 未分组 | 各分组 / +，当前项墨色加粗，也是拖放目标）、
   按需唤出的搜索行、两行式的论文列表（标题衬线最多两行 + 「作者 · 发表于 · 年 · 分组」，
   右边淡淡的产物词与加入日期，「…」悬停才现）、筛选时的计数、任务行。
   0.7.0–0.17.0 的表格（列头、display: contents 网格、勾选列、斑马底）整个退役。

   行为：
   · 点行打开笔记（getLeaf("tab")，新标签页，管理界面留在原处）；⌘ / Ctrl 点行进入选择模式并勾上它；右键 / 「…」开行菜单。
   · 排序：页眉的 ↑↓ 图标开菜单，列在上、方向在下（换列用该列默认方向，见 nextSortState）。
   · 选择模式（.is-selecting，桌面）：「…」菜单里「选择论文」或 ⌘ 点行进入；行首出现勾选圈、点行改成勾选；
     底部浮一条动作条：生成处理指令 / 移到分组 / 全选 / 完成；Esc 退出。的勾选与全选都在这里。
   · 搜索：页眉的放大镜唤出搜索行并聚焦；Esc 或清空后再 Esc 收起；只读（触屏）常驻。
   · 拖行到分组标签上归组、200ms 去抖整表重画、保留滚动位置、四种空状态、任务行订阅 jobs.onChange：都照旧。
   · 只读模式（手机端）：不画页眉，设置钮走 addAction；没有选择、任务、导入。

   这一层只做「取数据 → 画 DOM → 把点击接到 features 层」三件事：行数据的组装、过滤、排序、徽章判定、
   分组合并全在 src/core/manager-model.ts（纯函数、有单测）。写 DOM 只用 createEl / setText。
   根元素上的类名一律带 pd- 前缀（根就是 .view-content，`is-phone` 会命中核心 288 条规则）。 */

import { ItemView, Menu, Notice, Platform, TFile, debounce, normalizePath, setIcon } from "obsidian";
import type { EventRef, ViewStateResult, WorkspaceLeaf } from "obsidian";
import type PaperDeskPlugin from "../plugin.ts";
import {
  DEFAULT_SORT,
  GROUP_FIELD,
  SERIES_FIELD,
  mergeSeries,
  sectionRows,
  nextSortState,
  buildRows,
  countByGroup,
  filterRows,
  formatElapsed,
  isTranslationNote,
  legacyTranslationName,
  mergeGroups,
  sortRows,
} from "../core/manager-model.ts";
import type { PaperRow, RowSection, SortKey, SortState } from "../core/manager-model.ts";
import type { JobsSnapshot } from "../services/jobs.ts";
import { revealInFinder } from "../services/desktop.ts";
import { logError, logInfo } from "../services/log.ts";
import { ConfirmModal, GroupNameModal } from "../modals/group-name.ts";
import { ShortTitleModal } from "../modals/short-title.ts";
import { pickAndEnqueue } from "../features/import.ts";
import { runScan } from "../features/scan.ts";
import { openSelfCheck } from "../features/selfcheck.ts";
import { generateInstructions } from "../features/instructions.ts";
import { runReextractForFile } from "../features/material.ts";
import { trashFolder, trashPaper } from "../features/paper-actions.ts";

export const MANAGER_VIEW_TYPE = "paper-desk-manager";

/** 拖拽行时写进 dataTransfer 的 MIME，分组栏只认这个 */
const DRAG_MIME = "application/x-paper-desk-note";

/** 排序菜单里的列（0.18.0 起没有列头，这份就是排序的全部入口）。 */
const SORT_KEYS: { key: SortKey; label: string }[] = [
  { key: "title", label: "名称" },
  { key: "venue", label: "发表于" },
  { key: "year", label: "年份" },
  { key: "group", label: "分组" },
  { key: "added", label: "加入日期" },
];

/** 产物：行里只写有的那几个词（没有不占位），读屏另有一句摘要。 */
const ARTS: { field: "translated" | "summarized" | "explained" | "qa"; name: string }[] = [
  { field: "translated", name: "译文" },
  { field: "summarized", name: "概括" },
  { field: "explained", name: "讲解" },
  { field: "qa", name: "问答" },
];

/** 读屏用的产物摘要：「已有译文、讲解；暂无概括、问答」。 */
function artsSummary(badges: PaperRow["badges"]): string {
  const have = ARTS.filter((a) => badges[a.field]).map((a) => a.name);
  const lack = ARTS.filter((a) => !badges[a.field]).map((a) => a.name);
  const parts: string[] = [];
  if (have.length > 0) parts.push(`已有${have.join("、")}`);
  if (lack.length > 0) parts.push(`暂无${lack.join("、")}`);
  return parts.join("；");
}

export class ManagerView extends ItemView {
  private plugin: PaperDeskPlugin;

  private rows: PaperRow[] = [];
  private query = "";
  /** null = 全部，"" = 未分组，其他 = 该分组 */
  private group: string | null = null;
  private sort: SortState = { ...DEFAULT_SORT };

  private tabsEl!: HTMLElement;
  /** 标签行放不下时的「更多」钮（0.21.0），收进去的分组在它的菜单里 */
  private tabsMoreBtn: HTMLButtonElement | null = null;
  /** 收进「更多」里的分组名 */
  private overflowGroups: string[] = [];
  /** 折叠起来的系列节，键是 `分组\u0000系列`；随工作区布局保存 */
  private collapsed = new Set<string>();
  /** 最近一次画出来的分节（null = 平铺），页眉统计用 */
  private lastSections: RowSection[] | null = null;
  private selbarSeriesBtn: HTMLButtonElement | null = null;
  /** 页眉（只读模式不画：宿主顶栏已有标题，设置钮走 addAction）。
      **不能叫 `titleEl`**（0.14.3）：核心 ItemView 自己有 `titleEl`，同名字段会把它覆盖掉，onOpen 永远不被调。 */
  private heroTitleEl: HTMLElement | null = null;
  private heroSubEl: HTMLElement | null = null;
  private searchBtn: HTMLButtonElement | null = null;
  private toolsEl!: HTMLElement;
  private searchEl!: HTMLElement;
  private searchInput!: HTMLInputElement;
  private sortBtn!: HTMLButtonElement;
  /** 勾选的论文（笔记路径）；「生成处理指令」「移到分组」按它取论文 */
  private selected = new Set<string>();
  /** 选择模式（0.18.0）：行首勾选圈 + 底部动作条；退出时清空勾选 */
  private selecting = false;
  private selbarCountEl: HTMLElement | null = null;
  private selbarGenBtn: HTMLButtonElement | null = null;
  private selbarMoveBtn: HTMLButtonElement | null = null;
  /** 只读模式（0.11.0）：手机端没有 Electron 与 node，只留浏览、打开笔记 / PDF、分组。 */
  private readonly readOnly = Platform.isMobile;
  /** 触屏（0.12.0）：只改尺寸与字号，形制与桌面同一份。类名必须带前缀。 */
  private readonly phone = Platform.isPhone;
  private readonly tablet = Platform.isTablet;
  /** 最近一次画出来的行，全选按它算 */
  private lastShown: PaperRow[] = [];
  /** 首屏：布局未就绪时为 true，renderRows 画加载态而不是空态 */
  private loading = false;
  private scrollEl!: HTMLElement;
  private listEl!: HTMLElement;
  private tasksEl!: HTMLElement;
  private countEl!: HTMLElement;

  /** 每个运行中任务的耗时文本节点，每秒刷一次 */
  private elapsed: { el: HTMLElement; from: number }[] = [];

  private refreshSoon = debounce(() => this.refresh(), 200, true);

  constructor(leaf: WorkspaceLeaf, plugin: PaperDeskPlugin) {
    super(leaf);
    this.plugin = plugin;
    // 可导航（0.9.1）：保留导航属性以便前进 / 后退；0.20.1 起笔记与 PDF 都在新标签页打开，管理界面留在原处。
    this.navigation = true;
  }

  getViewType(): string {
    return MANAGER_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "论文管理";
  }

  getIcon(): string { return "book-open"; }

  /** 视图状态（0.21.0）：当前分组、排序、搜索词、折叠的系列节，随工作区布局保存，重开回到原处。 */
  getState(): Record<string, unknown> {
    return {
      group: this.group,
      sort: { ...this.sort },
      query: this.query,
      collapsed: [...this.collapsed],
    };
  }

  /** 命令打开时传的是空对象（只有 type），这里只合并给了的键，不把没给的重置成默认。 */
  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const s = (state ?? {}) as Record<string, unknown>;
    let changed = false;
    if (s.group === null || typeof s.group === "string") {
      this.group = s.group as string | null;
      changed = true;
    }
    const sort = s.sort as Partial<SortState> | undefined;
    if (sort && typeof sort.key === "string" && (sort.dir === "asc" || sort.dir === "desc")) {
      this.sort = { key: sort.key as SortKey, dir: sort.dir };
      changed = true;
    }
    if (typeof s.query === "string") {
      this.query = s.query;
      changed = true;
    }
    if (Array.isArray(s.collapsed)) {
      this.collapsed = new Set(s.collapsed.filter((k): k is string => typeof k === "string"));
      changed = true;
    }
    await super.setState(state, result);
    // setState 在 onOpen 之后到；DOM 已在就按恢复的状态重画
    if (changed && this.listEl) {
      if (this.searchInput) {
        this.searchInput.value = this.query;
        this.searchEl.toggleClass("has-value", this.query !== "");
        if (this.query !== "" && !this.readOnly) this.setSearching(true);
      }
      this.refresh();
    }
  }

  private saveViewState(): void {
    this.app.workspace.requestSaveLayout();
  }

  /** 0.13.3 排查：核心 View.open 里 load() 若同步抛错，会被 leaf.open 吞成一行 console.error；这里先落盘再往上抛。 */
  load(): void {
    logInfo("manager", "视图 load 开始");
    try {
      super.load();
    } catch (e) {
      logError("manager", "视图 load 抛错", e);
      throw e;
    }
    logInfo("manager", "视图 load 完成", { heroTitleEl: !!this.heroTitleEl, contentChildren: this.contentEl.childElementCount });
  }

  async onOpen(): Promise<void> {
    logInfo("manager", "视图 onOpen 开始", {
      readOnly: this.readOnly,
      phone: this.phone,
      tablet: this.tablet,
      layoutReady: this.app.workspace.layoutReady,
    });
    try {
      this.openInner();
    } catch (e) {
      logError("manager", "视图 onOpen 失败", e);
      throw e;
    }
    logInfo("manager", "视图 onOpen 完成", { rows: this.rows.length });
  }

  private openInner(): void {
    this.buildDom();

    // 局部刷新的四个触发源；只认论文笔记文件夹里的动静
    this.registerEvent(
      this.app.metadataCache.on("changed", (file: TFile) => {
        if (this.inNotesFolder(file.path)) this.refreshSoon();
      })
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath: string) => {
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
    // 0.18.3：跟随「设置 → 编辑器 → 可读行宽」。核心把 is-readable-line-width 挂在各个笔记视图自己的元素上、
    // 不在 body，所以这里自己读配置、自己在根上挂类；config-changed 与 getConfig 是核心未公开的 api
    this.registerEvent(
      (this.app.vault as unknown as { on(name: "config-changed", cb: () => void): EventRef }).on("config-changed", () =>
        this.syncReadableWidth()
      )
    );

    // 队列变化 → 任务行；register() 会在 onClose 时自动退订
    this.register(this.plugin.jobs.onChange(() => this.renderTasks()));
    // 标签行一行封顶（0.21.0）：视图宽度变了就重新算哪些分组收进「更多」
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => this.fitTabs());
      ro.observe(this.tabsEl);
      this.register(() => ro.disconnect());
    }
    this.registerInterval(window.setInterval(() => this.tickElapsed(), 1000));

    // 布局就绪前 metadataCache 可能还没填满，此时画出来的是假的「还没有论文」；先画加载态
    this.loading = !this.app.workspace.layoutReady;
    this.refresh();
    if (this.loading) {
      this.app.workspace.onLayoutReady(() => {
        this.loading = false;
        this.refresh();
      });
    }
  }

  async onClose(): Promise<void> {
    // 事件与订阅都走 register*，不用手动清理
  }

  // ── 数据 ────────────────────────────────────────────────────────────

  private inNotesFolder(path: string): boolean {
    return path.startsWith(normalizePath(this.plugin.settings.notesFolder) + "/");
  }

  /**
   * 从 metadataCache 取一遍论文笔记。
   * 旧的独立译文笔记（`… 中文翻译.md`）不当论文显示，但会记进 legacy 集合——
   * 0.2.0 之前翻译的论文，译文徽章要靠它才亮得起来。
   */
  private collectRows(): PaperRow[] {
    const prefix = normalizePath(this.plugin.settings.notesFolder) + "/";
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
          hasLegacyTranslation: legacy.has(legacyTranslationName(file.basename)),
        };
      })
    );
  }

  private fileFor(row: PaperRow): TFile | null {
    const file = this.app.vault.getAbstractFileByPath(row.path);
    return file instanceof TFile ? file : null;
  }

  /** 分组栏的顺序：设置里的顺序在前，笔记里冒出来的补在后 */
  private groups(): string[] {
    return mergeGroups(this.plugin.settings.groups, this.rows);
  }

  /** 当前分组栏选中范围内的行（状态筛选与搜索之前） */
  private rowsInGroup(): PaperRow[] {
    return filterRows(this.rows, { group: this.group });
  }

  /** 重取数据并重画（搜索行与任务行不动）。 */
  private refresh(): void {
    this.rows = this.collectRows();
    // 笔记里冒出来的分组收进设置（0.21.0），这样才能置顶、排序；只在有变化时写
    const merged = this.groups();
    if (merged.join("\u0000") !== this.plugin.settings.groups.join("\u0000")) void this.persistGroups(merged);
    // 选中的分组被删光了就退回全部
    if (this.group !== null && this.group !== "" && !this.groups().includes(this.group)) this.group = null;
    this.renderHero();
    this.renderTabs();
    this.renderSortButton();
    this.renderRows();
  }

  // ── 骨架 ────────────────────────────────────────────────────────────

  /** 「可读行宽」开着 → pd-readable（列封顶 --pd-col 居中）；关着 → 铺满视图 */
  private syncReadableWidth(): void {
    const vault = this.app.vault as unknown as { getConfig?(key: string): unknown };
    const on = vault.getConfig ? vault.getConfig("readableLineLength") !== false : true;
    this.contentEl.toggleClass("pd-readable", on);
  }

  private buildDom(): void {
    const root = this.contentEl;
    root.empty();
    root.addClass("pd-mgr");
    root.toggleClass("is-readonly", this.readOnly);
    root.toggleClass("pd-phone", this.phone);
    root.toggleClass("pd-tablet", this.tablet);
    this.syncReadableWidth();

    // 唯一的滚动容器，里面居中一列（0.18.1 起没有内栏：Obsidian 自己的文件树已经在最左，再画一条就是双侧栏）
    this.scrollEl = root.createDiv({ cls: "pd-mgr-scroll" });
    const page = this.scrollEl.createDiv({ cls: "pd-mgr-page" });

    if (this.readOnly) {
      // 触屏：不画页眉；设置钮挂进宿主顶栏右侧（核心给它触控尺寸的命中区）
      this.addAction("settings", "设置", () => this.openSettings());
    } else {
      this.buildHero(page);
    }

    // 分组：标题下一行文字标签（当前项墨色加粗，其余三级灰），也是拖放目标
    this.tabsEl = page.createDiv({ cls: "pd-mgr-tabs", attr: { role: "tablist", "aria-label": "分组" } });

    // 搜索行：桌面 .is-searching 时出现，只读常驻（多两枚 chip）
    this.toolsEl = page.createDiv({ cls: "pd-mgr-tools" });
    const search = this.toolsEl.createDiv({ cls: "pd-mgr-search" });
    this.searchEl = search;
    setIcon(search.createSpan({ cls: "pd-mgr-search-icon" }), "search");
    const input = search.createEl("input", {
      cls: "pd-mgr-search-input",
      attr: { type: "search", placeholder: "搜索简称、标题、作者、发表于", "aria-label": "搜索论文" },
    });
    this.searchInput = input;
    input.addEventListener("input", () => {
      this.query = input.value;
      search.toggleClass("has-value", input.value !== "");
      this.renderRows();
    });
    input.addEventListener("keydown", (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      if (this.query !== "") this.clearSearch();
      else this.setSearching(false);
    });
    // 核心把 input[type=search] 原生的 ✕ 藏掉了，自己补一枚；有内容才显示（CSS 认 .has-value）。
    // mousedown 阻止默认：否则 iPhone 上点它先让输入框失焦、键盘收起，再被 focus() 拉起来，闪一下。
    const clear = search.createEl("button", {
      cls: "pd-mgr-search-clear",
      attr: { type: "button", "aria-label": "清除搜索" },
    });
    setIcon(clear, "circle-x");
    clear.addEventListener("mousedown", (ev: MouseEvent) => ev.preventDefault());
    clear.addEventListener("click", () => this.clearSearch());

    // 只读工具条的排序 chip（列 + 方向同一张菜单）
    this.sortBtn = this.toolsEl.createEl("button", {
      cls: "pd-mgr-chip pd-mgr-sortbtn",
      attr: { type: "button", "aria-label": "排序" },
    });
    this.sortBtn.addEventListener("click", (ev: MouseEvent) => this.showSortMenu(ev));

    this.listEl = page.createDiv({ cls: "pd-mgr-list", attr: { role: "list" } });
    // 搜索 / 排序 / 分组后计数会变，polite 让读屏在空闲时播一句，连续击键会被合并
    this.countEl = page.createDiv({ cls: "pd-mgr-count", attr: { "aria-live": "polite", "aria-atomic": "true" } });
    this.tasksEl = page.createDiv({ cls: "pd-mgr-tasks" });

    if (!this.readOnly) this.buildSelbar(root);

    // Esc：先退搜索、再退选择模式
    root.addEventListener("keydown", (ev: KeyboardEvent) => {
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
  private buildHero(page: HTMLElement): void {
    const hero = page.createDiv({ cls: "pd-mgr-hero" });
    const text = hero.createDiv({ cls: "pd-mgr-hero-text" });
    this.heroTitleEl = text.createEl("h1", { cls: "pd-mgr-h1" });
    this.heroSubEl = text.createDiv({ cls: "pd-mgr-sub" });

    const actions = hero.createDiv({ cls: "pd-mgr-hero-actions" });
    this.searchBtn = this.iconButton(actions, "搜索", "search", () => this.setSearching(!this.contentEl.hasClass("is-searching")));
    this.iconButton(actions, "排序", "arrow-up-down", (ev) => this.showSortMenu(ev));
    this.iconButton(actions, "更多", "ellipsis", (ev) => this.showMoreMenu(ev));
    this.actionButton(actions, "导入 PDF", "file-plus", () => void pickAndEnqueue(this.plugin));
  }

  /** 选择模式的浮动动作条：已选 N 篇 · 生成处理指令 · 移到分组 · 全选 · 完成 */
  private buildSelbar(root: HTMLElement): void {
    const bar = root.createDiv({ cls: "pd-mgr-selbar", attr: { role: "toolbar", "aria-label": "已选论文的操作" } });
    this.selbarCountEl = bar.createSpan({ cls: "pd-mgr-selbar-count" });
    this.selbarGenBtn = this.actionButton(bar, "生成处理指令", "clipboard-list", () => void this.generateForSelected());
    this.selbarMoveBtn = bar.createEl("button", { cls: "pd-mgr-btn", attr: { type: "button" } });
    setIcon(this.selbarMoveBtn.createSpan({ cls: "pd-mgr-btn-icon" }), "folder");
    this.selbarMoveBtn.createSpan({ text: "移到分组" });
    setIcon(this.selbarMoveBtn.createSpan({ cls: "pd-mgr-chip-dir" }), "chevron-down");
    this.selbarMoveBtn.addEventListener("click", (ev: MouseEvent) => this.showBulkMoveMenu(ev));
    // 移到系列（0.21.0）：只在选中了某个分组时有意义
    this.selbarSeriesBtn = bar.createEl("button", { cls: "pd-mgr-btn pd-mgr-selbar-series", attr: { type: "button" } });
    setIcon(this.selbarSeriesBtn.createSpan({ cls: "pd-mgr-btn-icon" }), "list");
    this.selbarSeriesBtn.createSpan({ text: "移到系列" });
    setIcon(this.selbarSeriesBtn.createSpan({ cls: "pd-mgr-chip-dir" }), "chevron-down");
    this.selbarSeriesBtn.addEventListener("click", (ev: MouseEvent) => this.showBulkSeriesMenu(ev));
    const all = bar.createEl("button", { cls: "pd-mgr-btn", attr: { type: "button" }, text: "全选" });
    all.addEventListener("click", () => {
      for (const r of this.lastShown) this.selected.add(r.path);
      this.renderRows();
    });
    this.iconButton(bar, "完成", "x", () => this.setSelecting(false));
  }

  /** 触屏按下态：iOS 上按钮的 :active 不可靠、:hover 点一下会粘住，改由 touch 事件切 `is-pressed`。
      一处代理在根元素上，行主体按下时亮整行（父级 .pd-mgr-row），其余控件亮自己。手指一动（滚动）就撤掉。 */
  private bindPressFeedback(root: HTMLElement): void {
    const SELECTOR = ".pd-mgr-row-main, .pd-mgr-chip, .pd-mgr-more, .pd-mgr-btn, .pd-mgr-ib, .pd-mgr-tab, .pd-mgr-tab-add, .pd-mgr-tab-more, .pd-mgr-search-clear, .pd-mgr-sech";
    let pressed: HTMLElement | null = null;
    const release = (): void => {
      pressed?.removeClass("is-pressed");
      pressed = null;
    };
    root.addEventListener(
      "touchstart",
      (ev: TouchEvent) => {
        release();
        const hit = (ev.target as HTMLElement | null)?.closest<HTMLElement>(SELECTOR) ?? null;
        if (!hit) return;
        pressed = hit.hasClass("pd-mgr-row-main") ? (hit.parentElement ?? hit) : hit;
        pressed.addClass("is-pressed");
      },
      { passive: true }
    );
    root.addEventListener("touchend", release, { passive: true });
    root.addEventListener("touchcancel", release, { passive: true });
    root.addEventListener("touchmove", release, { passive: true });
  }

  /** 主按钮：墨色底、带字 */
  private actionButton(parent: HTMLElement, label: string, icon: string, onClick: () => void): HTMLButtonElement {
    const btn = parent.createEl("button", {
      cls: "pd-mgr-btn mod-cta",
      attr: { type: "button", "aria-label": label },
    });
    setIcon(btn.createSpan({ cls: "pd-mgr-btn-icon" }), icon);
    btn.createSpan({ cls: "pd-mgr-btn-text", text: label });
    btn.addEventListener("click", onClick);
    return btn;
  }

  /** 次要按钮：淡底、带字 */
  private plainButton(parent: HTMLElement, label: string, icon: string, onClick: () => void): HTMLButtonElement {
    const btn = parent.createEl("button", { cls: "pd-mgr-btn", attr: { type: "button" } });
    setIcon(btn.createSpan({ cls: "pd-mgr-btn-icon" }), icon);
    btn.createSpan({ cls: "pd-mgr-btn-text", text: label });
    btn.addEventListener("click", onClick);
    return btn;
  }

  /** 图标钮：透明、三级灰，名字放 tooltip */
  private iconButton(parent: HTMLElement, label: string, icon: string, onClick: (ev: MouseEvent) => void): HTMLButtonElement {
    const btn = parent.createEl("button", {
      cls: "pd-mgr-ib",
      attr: { type: "button", "aria-label": label, title: label },
    });
    setIcon(btn, icon);
    btn.addEventListener("click", onClick);
    return btn;
  }

  /** 搜索行开合（桌面）；收起时顺带清空搜索 */
  private setSearching(on: boolean): void {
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
  private clearSearch(): void {
    this.query = "";
    this.searchInput.value = "";
    this.searchEl.removeClass("has-value");
    this.renderRows();
    this.searchInput.focus();
  }

  private openSettings(): void {
    // app.setting 不在公开类型里，但从 Obsidian 0.15 起就是这两个方法
    const setting = (this.app as unknown as {
      setting?: { open(): void; openTabById(id: string): void };
    }).setting;
    if (!setting) {
      new Notice("打不开设置页，请从「设置 → 第三方插件 → Paper Desk」进入。");
      return;
    }
    setting.open();
    setting.openTabById("paper-desk");
  }

  /** 页眉「…」：选择论文、扫描、自检、设置 */
  private showMoreMenu(ev: MouseEvent): void {
    const menu = new Menu();
    menu.addItem((i) =>
      i
        .setTitle(this.selecting ? "完成选择" : "选择论文…")
        .setIcon("list-checks")
        .onClick(() => this.setSelecting(!this.selecting))
    );
    menu.addSeparator();
    menu.addItem((i) => i.setTitle("扫描文件夹").setIcon("folder-search").onClick(() => runScan(this.plugin)));
    menu.addItem((i) => i.setTitle("自检").setIcon("stethoscope").onClick(() => openSelfCheck(this.plugin)));
    menu.addItem((i) => i.setTitle("设置").setIcon("settings").onClick(() => this.openSettings()));
    menu.showAtMouseEvent(ev);
  }

  // ── 分组标签行 ──────────────────────────────────────────────────────

  private renderTabs(): void {
    this.tabsEl.empty();
    const counts = countByGroup(this.rows);
    this.tab("全部", null, this.rows.length);
    this.tab("未分组", "", counts[""] ?? 0);
    const groups = this.groups();
    if (groups.length > 0) this.tabsEl.createSpan({ cls: "pd-mgr-tab-sep", attr: { "aria-hidden": "true" } });
    for (const name of groups) this.tab(name, name, counts[name] ?? 0);
    // 「更多」（0.21.0）：标签放不下一行时，后面的收进这枚钮的菜单里；fitTabs 决定显不显示
    this.tabsMoreBtn = this.tabsEl.createEl("button", {
      cls: "pd-mgr-tab pd-mgr-tab-more",
      attr: { type: "button", "aria-haspopup": "menu", "aria-label": "更多分组" },
    });
    this.tabsMoreBtn.addEventListener("click", (ev: MouseEvent) => this.showOverflowMenu(ev));
    const add = this.tabsEl.createEl("button", {
      cls: "pd-mgr-tab-add",
      attr: { type: "button", "aria-label": "新建分组", title: "新建分组" },
    });
    setIcon(add, "plus");
    add.addEventListener("click", () => this.promptNewGroup());
    this.fitTabs();
  }

  /**
   * 标签行一行封顶（0.21.0）：按宽度从左往右放，放不下的分组标签收进「更多 N」；
   * 当前分组一定可见（它在尾巴里就把最后一枚可见的换出去）。拖行归组时 CSS 把收起的全部放出来（允许换行）。
   */
  private fitTabs(): void {
    const more = this.tabsMoreBtn;
    if (!more || !this.tabsEl.isConnected) return;
    const tabs = Array.from(this.tabsEl.querySelectorAll<HTMLElement>(".pd-mgr-tab.is-group"));
    for (const t of tabs) t.removeClass("is-overflow");
    more.hide();
    this.overflowGroups = [];
    if (tabs.length === 0) return;
    const available = this.tabsEl.clientWidth;
    if (available <= 0) return;
    const gap = parseFloat(getComputedStyle(this.tabsEl).columnGap) || 20;
    const fixed = Array.from(this.tabsEl.children).filter((el) => !el.hasClass("is-group") && el !== more);
    let used = fixed.reduce((n, el) => n + (el as HTMLElement).offsetWidth + gap, 0);
    // 先量「更多」钮的宽（显示出来量完再藏）
    more.setText("更多 99");
    more.show();
    const moreWidth = more.offsetWidth + gap;
    more.hide();
    const fitsAll = used + tabs.reduce((n, t) => n + t.offsetWidth + gap, 0) <= available + gap;
    if (fitsAll) return;
    const limit = available - moreWidth;
    const visible: HTMLElement[] = [];
    const hidden: HTMLElement[] = [];
    for (const t of tabs) {
      const w = t.offsetWidth + gap;
      if (hidden.length === 0 && used + w <= limit) {
        used += w;
        visible.push(t);
      } else {
        hidden.push(t);
      }
    }
    // 当前分组在尾巴里：与最后一枚可见的互换位置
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
    more.setText(`更多 ${hidden.length}`);
    more.show();
  }

  /** 「更多 N」的菜单：收起来的分组，点了就切过去（分组本身的改名 / 删除仍在右键菜单里） */
  private showOverflowMenu(ev: MouseEvent): void {
    const menu = new Menu();
    menu.setNoIcon();
    const counts = countByGroup(this.rows);
    for (const name of this.overflowGroups) {
      menu.addItem((i) =>
        i.setTitle(`${name}（${counts[name] ?? 0}）`).setChecked(this.group === name).onClick(() => this.selectGroup(name))
      );
    }
    menu.showAtMouseEvent(ev);
  }

  /** 一枚分组标签：既是筛选，也是拖放目标（全部除外）。计数不画（样稿定的），留在读屏标签与分组菜单里。
      桌面右键分组标签开改名 / 删除；触屏没有右键，再点一次已选中的分组标签开同一张菜单。 */
  private tab(label: string, group: string | null, count: number): void {
    const active = this.group === group;
    const item = this.tabsEl.createEl("button", {
      cls: `pd-mgr-tab${active ? " is-active" : ""}${group !== null && group !== "" ? " is-group" : ""}`,
      attr: { type: "button", role: "tab", "aria-selected": String(active), "aria-label": `${label}，${count} 篇` },
      text: label,
    });
    if (group !== null && group !== "") item.dataset.group = group;
    item.addEventListener("click", (ev: MouseEvent) => {
      if (active && this.readOnly && group !== null && group !== "") this.showGroupMenu(group, ev);
      else this.selectGroup(group);
    });
    if (group !== null && group !== "") {
      item.addEventListener("contextmenu", (ev: MouseEvent) => {
        ev.preventDefault();
        this.showGroupMenu(group, ev);
      });
    }
    // 拖放目标：未分组 = 清掉 group 字段
    if (group !== null) {
      item.addEventListener("dragover", (ev: DragEvent) => {
        if (!ev.dataTransfer?.types.includes(DRAG_MIME)) return;
        ev.preventDefault();
        ev.dataTransfer.dropEffect = "move";
        item.addClass("is-drop");
      });
      item.addEventListener("dragleave", () => item.removeClass("is-drop"));
      item.addEventListener("drop", (ev: DragEvent) => {
        item.removeClass("is-drop");
        const path = ev.dataTransfer?.getData(DRAG_MIME) ?? "";
        if (path === "") return;
        ev.preventDefault();
        void this.setGroupByPath(path, group);
      });
    }
  }

  private selectGroup(group: string | null): void {
    this.group = group;
    // 「分组」在具体分组范围里是常量，按它排序没有意义；退回默认排序
    if (group !== null && this.sort.key === "group") this.sort = { ...DEFAULT_SORT };
    this.renderHero();
    this.renderTabs();
    this.renderSortButton();
    this.renderRows();
    this.saveViewState();
  }

  private promptNewGroup(onCreated?: (name: string) => void): void {
    new GroupNameModal(this.app, {
      title: "新建分组",
      submitLabel: "新建",
      taken: this.groups(),
      onSubmit: (name) => {
        void this.persistGroups([...this.plugin.settings.groups, name]).then(() => {
          this.refresh();
          onCreated?.(name);
        });
      },
    }).open();
  }

  private promptRenameGroup(group: string): void {
    new GroupNameModal(this.app, {
      title: "重命名分组",
      initial: group,
      submitLabel: "重命名",
      taken: this.groups().filter((g) => g !== group),
      onSubmit: (name) => void this.renameGroup(group, name),
    }).open();
  }

  private promptDeleteGroup(group: string): void {
    const n = this.rows.filter((r) => r.group === group).length;
    new ConfirmModal(this.app, {
      title: `删除分组「${group}」`,
      body:
        n === 0
          ? "这个分组是空的，删掉不影响任何笔记。"
          : `组里的 ${n} 篇论文会变成未分组（只清掉它们笔记里的 group 属性，笔记本身不动）。`,
      confirmLabel: "删除",
      danger: true,
      onConfirm: () => void this.deleteGroup(group),
    }).open();
  }

  /** 分组标签的右键菜单（桌面）；触屏没有右键，再点一次已选中的分组标签也开它。 */
  private showGroupMenu(group: string, ev: MouseEvent): void {
    const menu = new Menu();
    const first = this.groups()[0] === group;
    menu.addItem((i) =>
      i.setTitle("置顶").setIcon("arrow-up").setDisabled(first).onClick(() => void this.moveGroupToFront(group))
    );
    menu.addItem((i) => i.setTitle("重命名").setIcon("pencil").onClick(() => this.promptRenameGroup(group)));
    menu.addItem((i) =>
      i.setTitle("删除分组").setIcon("trash-2").setWarning(true).onClick(() => this.promptDeleteGroup(group))
    );
    menu.showAtMouseEvent(ev);
  }

  private async persistGroups(groups: string[]): Promise<void> {
    this.plugin.settings.groups = groups;
    await this.plugin.saveSettings();
  }

  /** 分组标签右键「置顶」（0.21.0）：挪到设置顺序的最前面 */
  private async moveGroupToFront(group: string): Promise<void> {
    await this.persistGroups([group, ...this.groups().filter((g) => g !== group)]);
    this.refresh();
  }

  // ── 系列：分组内的第二层（0.21.0）────────────────────────────────────

  /** 某个分组里系列的显示顺序：设置里的在前，笔记里冒出来的补后 */
  private seriesOrder(group: string): string[] {
    return mergeSeries(this.plugin.settings.series[group] ?? [], this.rows.filter((r) => r.group === group));
  }

  private async persistSeries(group: string, order: string[]): Promise<void> {
    this.plugin.settings.series = { ...this.plugin.settings.series, [group]: order };
    await this.plugin.saveSettings();
  }

  /** 写 frontmatter 的 series；空串 = 删掉该字段 */
  private async setSeries(file: TFile, series: string): Promise<void> {
    try {
      await this.plugin.notes.setFrontmatter(file, { [SERIES_FIELD]: series === "" ? null : series });
    } catch (e) {
      new Notice(`系列写入失败：${e instanceof Error ? e.message : String(e)}`);
    }
  }

  private collapsedKey(group: string, series: string): string {
    return `${group}\u0000${series}`;
  }

  private toggleSection(group: string, series: string): void {
    const key = this.collapsedKey(group, series);
    if (this.collapsed.has(key)) this.collapsed.delete(key);
    else this.collapsed.add(key);
    this.renderRows();
    this.saveViewState();
  }

  private promptNewSeries(group: string, onCreated: (name: string) => void): void {
    new GroupNameModal(this.app, {
      title: `在「${group}」里新建系列`,
      fieldLabel: "系列名",
      submitLabel: "新建",
      taken: this.seriesOrder(group),
      onSubmit: (name) => {
        void this.persistSeries(group, [...this.seriesOrder(group), name]).then(() => onCreated(name));
      },
    }).open();
  }

  /** 「移到系列」一组菜单项：当前所在系列打勾禁用；末尾「移出系列」「新建系列并移入…」 */
  private addSeriesItems(menu: Menu, group: string, current: string | null, apply: (series: string) => void): void {
    for (const name of this.seriesOrder(group)) {
      const on = current === name;
      menu.addItem((i) =>
        i.setTitle(`移到「${name}」`).setIcon("list").setChecked(on).setDisabled(on).onClick(() => apply(name))
      );
    }
    if (current !== "" && current !== null) {
      menu.addItem((i) => i.setTitle("移出系列").setIcon("folder-minus").onClick(() => apply("")));
    }
    menu.addItem((i) =>
      i.setTitle("新建系列并移入…").setIcon("folder-plus").onClick(() => this.promptNewSeries(group, apply))
    );
  }

  /** 动作条「移到系列」：只在选中了具体分组时可用，把勾选的全部移进同一个系列 */
  private showBulkSeriesMenu(ev: MouseEvent): void {
    const group = this.group;
    if (group === null || group === "") return;
    const files = this.selectedNotes();
    if (files.length === 0) return;
    const menu = new Menu();
    this.addSeriesItems(menu, group, null, (series) => {
      void (async () => {
        for (const f of files) await this.setSeries(f, series);
        new Notice(series === "" ? `${files.length} 篇已移出系列` : `${files.length} 篇已移到「${series}」`);
      })();
    });
    menu.showAtMouseEvent(ev);
  }

  private async setGroupByPath(path: string, group: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return;
    await this.setGroup(file, group);
  }

  /** 归组 = 写 frontmatter 的 group；空串 = 删掉该字段。换了分组就连 series 一起清掉（系列只在原分组里有意义）。 */
  private async setGroup(file: TFile, group: string): Promise<void> {
    try {
      const before = this.plugin.notes.getFrontmatter(file);
      const prev = typeof before[GROUP_FIELD] === "string" ? (before[GROUP_FIELD] as string).trim() : "";
      const data: Record<string, unknown> = { [GROUP_FIELD]: group === "" ? null : group };
      if (prev !== group) data[SERIES_FIELD] = null;
      await this.plugin.notes.setFrontmatter(file, data);
    } catch (e) {
      new Notice(`分组写入失败：${e instanceof Error ? e.message : String(e)}`);
    }
  }

  private async renameGroup(from: string, to: string): Promise<void> {
    const stored = this.plugin.settings.groups.includes(from)
      ? this.plugin.settings.groups.map((g) => (g === from ? to : g))
      : [...this.plugin.settings.groups, to];
    await this.persistGroups(stored);
    const members = this.rows.filter((r) => r.group === from);
    for (const row of members) {
      const file = this.fileFor(row);
      if (file) await this.setGroup(file, to);
    }
    if (this.group === from) this.group = to;
    new Notice(members.length === 0 ? `已重命名为「${to}」` : `已重命名为「${to}」，更新了 ${members.length} 篇笔记`);
    this.refresh();
  }

  private async deleteGroup(group: string): Promise<void> {
    await this.persistGroups(this.plugin.settings.groups.filter((g) => g !== group));
    const members = this.rows.filter((r) => r.group === group);
    for (const row of members) {
      const file = this.fileFor(row);
      if (file) await this.setGroup(file, "");
    }
    if (this.group === group) this.group = null;
    new Notice(members.length === 0 ? `已删除分组「${group}」` : `已删除分组「${group}」，${members.length} 篇论文变为未分组`);
    this.refresh();
  }

  // ── 页眉标题与统计 ───────────────────────────────────────────────────

  private scopeLabel(): string {
    return this.group === null ? "论文库" : this.group === "" ? "未分组" : this.group;
  }

  private renderHero(): void {
    if (!this.heroTitleEl || !this.heroSubEl) return; // 只读没有页眉，统计在底部计数里
    this.heroTitleEl.setText(this.scopeLabel());
    const scoped = this.rowsInGroup();
    if (this.rows.length === 0) {
      this.heroSubEl.setText("还没有论文");
      return;
    }
    if (scoped.length === 0) {
      this.heroSubEl.setText("这个分组还是空的");
      return;
    }
    const parts = [`${scoped.length} 篇`];
    const sections = this.lastSections?.filter((s) => s.name !== "").length ?? 0;
    if (sections > 0) parts.push(`${sections} 个系列`);
    this.heroSubEl.setText([...parts, ...this.artStats(scoped)].join(" · "));
  }

  /** 有译文 / 有概括的篇数（产物比状态更能说明「读到哪了」）；为零的不写 */
  private artStats(scoped: PaperRow[]): string[] {
    const translated = scoped.filter((r) => r.badges.translated).length;
    const summarized = scoped.filter((r) => r.badges.summarized).length;
    const parts: string[] = [];
    if (translated > 0) parts.push(`${translated} 篇有译文`);
    if (summarized > 0) parts.push(`${summarized} 篇有概括`);
    return parts;
  }

  // ── 排序：一张菜单，列在上、方向在下 ──────────────────────────────────

  /** 只读工具条的排序 chip：显示当前列与方向 */
  private renderSortButton(): void {
    this.sortBtn.empty();
    const current = SORT_KEYS.find((c) => c.key === this.sort.key);
    setIcon(this.sortBtn.createSpan({ cls: "pd-mgr-chip-icon" }), "arrow-up-down");
    this.sortBtn.createSpan({ cls: "pd-mgr-chip-text", text: current ? current.label : "排序" });
    setIcon(this.sortBtn.createSpan({ cls: "pd-mgr-chip-dir" }), "chevron-down");
    const dir = this.sort.dir === "asc" ? "升序" : "降序";
    this.sortBtn.setAttribute("aria-label", current ? `排序：${current.label}，${dir}` : "排序");
    this.sortBtn.setAttribute("aria-haspopup", "menu");
  }

  private showSortMenu(ev: MouseEvent): void {
    const menu = new Menu();
    menu.setNoIcon();
    for (const column of SORT_KEYS) {
      // 「分组」只在「全部」范围里有意义（其他范围里是常量）
      if (column.key === "group" && this.group !== null) continue;
      const key = column.key;
      const on = key === this.sort.key;
      menu.addItem((i) =>
        i
          .setTitle(column.label)
          .setChecked(on)
          .onClick(() => {
            if (on) return; // 当前列不翻方向，方向在下面两项
            this.sort = nextSortState(this.sort, key); // 换列用该列默认方向：日期与年份先看新的，文字先看 A→Z
            this.afterSortChange();
          })
      );
    }
    menu.addSeparator();
    const dirItem = (label: string, dir: "asc" | "desc"): void => {
      menu.addItem((i) =>
        i
          .setTitle(label)
          .setChecked(this.sort.dir === dir)
          .onClick(() => {
            if (this.sort.dir === dir) return;
            this.sort = { key: this.sort.key, dir };
            this.afterSortChange();
          })
      );
    };
    dirItem("升序", "asc");
    dirItem("降序", "desc");
    menu.showAtMouseEvent(ev);
  }

  private afterSortChange(): void {
    this.renderSortButton();
    this.renderRows();
    this.saveViewState();
  }

  // ── 列表 ────────────────────────────────────────────────────────────

  private renderRows(): void {
    const scrollTop = this.scrollEl.scrollTop;
    this.listEl.empty();

    const scoped = this.rowsInGroup();
    const shown = sortRows(filterRows(scoped, { query: this.query }), this.sort);
    this.lastShown = shown;
    // 已经不在列表里的（删了、移走了）从勾选里剔掉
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

    const count =
      this.rows.length === 0
        ? this.loading ? "" : this.readOnly ? "没有论文" : ""
        : shown.length === scoped.length
          ? this.readOnly ? [`${scoped.length} 篇论文`, ...this.artStats(scoped)].join(" · ") : ""
          : `显示 ${shown.length} / ${scoped.length} 篇`;
    if (this.countEl.getText() !== count) this.countEl.setText(count); // 没变就不动，免得 aria-live 重播
    this.scrollEl.scrollTop = scrollTop;
    this.renderSelbar();
  }

  /**
   * 列表主体：选中了具体分组、且组里有论文带 series 时按系列分节（0.21.0），否则平铺。
   * 节标题一行小字 + 篇数 + 折叠箭头；未分系列的行归到末尾的「未分系列」节。
   */
  private renderList(shown: PaperRow[]): void {
    const group = this.group;
    const sections = group !== null && group !== "" ? sectionRows(shown, this.seriesOrder(group)) : null;
    const prev = this.lastSections;
    this.lastSections = sections;
    // 系列数变了页眉那句统计才会变；重取一次
    if ((prev?.length ?? 0) !== (sections?.length ?? 0)) this.renderHero();
    if (!sections || group === null) {
      for (const row of shown) this.renderRow(row, this.listEl);
      return;
    }
    // 笔记里冒出来的系列收进设置，顺序才稳
    const order = this.seriesOrder(group);
    if (order.join("\u0000") !== (this.plugin.settings.series[group] ?? []).join("\u0000")) void this.persistSeries(group, order);
    for (const section of sections) {
      const name = section.name;
      const closed = this.collapsed.has(this.collapsedKey(group, name));
      const sec = this.listEl.createDiv({ cls: `pd-mgr-sec${closed ? " is-closed" : ""}` });
      const head = sec.createEl("button", {
        cls: "pd-mgr-sech",
        attr: { type: "button", "aria-expanded": String(!closed) },
      });
      setIcon(head.createSpan({ cls: "pd-mgr-sech-chev" }), "chevron-down");
      head.createSpan({ cls: "pd-mgr-sech-name", text: name === "" ? "未分系列" : name });
      head.createSpan({ cls: "pd-mgr-sech-count", text: String(section.rows.length) });
      head.addEventListener("click", () => this.toggleSection(group, name));
      const list = sec.createDiv({ cls: "pd-mgr-sec-list", attr: { role: "list" } });
      if (!closed) for (const row of section.rows) this.renderRow(row, list);
    }
  }

  // ── 选择模式与「生成处理指令」 ─────────────────────────────────────

  private setSelecting(on: boolean): void {
    if (this.readOnly) return;
    this.selecting = on;
    this.contentEl.toggleClass("is-selecting", on);
    if (!on) this.selected.clear();
    this.renderRows();
  }

  private toggleSelect(row: PaperRow, rowEl: HTMLElement): void {
    const on = !this.selected.has(row.path);
    if (on) this.selected.add(row.path);
    else this.selected.delete(row.path);
    rowEl.toggleClass("is-selected", on);
    rowEl.querySelector(".pd-mgr-check")?.setAttribute("aria-checked", String(on));
    this.renderSelbar();
  }

  private renderSelbar(): void {
    if (!this.selbarCountEl || !this.selbarGenBtn || !this.selbarMoveBtn) return;
    const n = this.selected.size;
    this.selbarCountEl.setText(n === 0 ? "还没勾选" : `已选 ${n} 篇`);
    this.selbarGenBtn.disabled = n === 0;
    this.selbarMoveBtn.disabled = n === 0;
    if (this.selbarSeriesBtn) {
      const inGroup = this.group !== null && this.group !== "";
      this.selbarSeriesBtn.toggle(inGroup);
      this.selbarSeriesBtn.disabled = n === 0 || !inGroup;
    }
    this.selbarGenBtn.setAttribute("title", n > 0 ? `为勾选的 ${n} 篇拼好提示词并复制` : "先勾选论文");
  }

  private selectedNotes(): TFile[] {
    return [...this.selected]
      .map((p) => this.app.vault.getAbstractFileByPath(p))
      .filter((f): f is TFile => f instanceof TFile);
  }

  private async generateForSelected(): Promise<void> {
    await generateInstructions(this.plugin, this.selectedNotes());
  }

  /** 动作条「移到分组」：把勾选的全部移进一个组（未分组 = 清字段），也可新建 */
  private showBulkMoveMenu(ev: MouseEvent): void {
    const files = this.selectedNotes();
    if (files.length === 0) return;
    const menu = new Menu();
    const move = async (group: string): Promise<void> => {
      for (const f of files) await this.setGroup(f, group);
      new Notice(group === "" ? `${files.length} 篇已移出分组` : `${files.length} 篇已移到「${group}」`);
    };
    for (const name of this.groups()) {
      menu.addItem((i) => i.setTitle(`移到「${name}」`).setIcon("folder").onClick(() => void move(name)));
    }
    menu.addItem((i) => i.setTitle("移出分组").setIcon("folder-minus").onClick(() => void move("")));
    menu.addSeparator();
    menu.addItem((i) =>
      i.setTitle("新建分组并移入…").setIcon("folder-plus").onClick(() => this.promptNewGroup((name) => void move(name)))
    );
    menu.showAtMouseEvent(ev);
  }

  private confirmTrash(row: PaperRow, file: TFile): void {
    new ConfirmModal(this.app, {
      title: `删除「${row.title}」`,
      body: `笔记和它的资料文件夹（PDF、正文、图表）会一起移到 ${trashFolder(this.plugin)}/，不会直接删除；清空那个文件夹由你自己做。`,
      confirmLabel: "移到待删除",
      danger: true,
      onConfirm: () => {
        void trashPaper(this.plugin, file)
          .then((moved) => {
            this.selected.delete(row.path);
            new Notice(`已移到待删除：${moved.length} 项`, 6000);
          })
          .catch((e: unknown) => new Notice(`删除失败：${e instanceof Error ? e.message : String(e)}`, 8000));
      },
    }).open();
  }

  // ── 空状态 ──────────────────────────────────────────────────────────

  private renderLoading(): void {
    const empty = this.listEl.createDiv({ cls: "pd-mgr-empty is-loading", attr: { "aria-busy": "true" } });
    setIcon(empty.createDiv({ cls: "pd-mgr-empty-icon" }), "loader");
    empty.createDiv({ cls: "pd-mgr-empty-title", text: "正在读取论文库…" });
  }

  private renderEmptyVault(): void {
    const empty = this.listEl.createDiv({ cls: "pd-mgr-empty" });
    setIcon(empty.createDiv({ cls: "pd-mgr-empty-icon" }), "book-open");
    empty.createDiv({ cls: "pd-mgr-empty-title", text: "还没有论文" });
    if (this.readOnly) {
      empty.createDiv({
        cls: "pd-mgr-empty-body",
        text: `「${this.plugin.settings.notesFolder}」里还没有论文笔记。导入要在 Mac 上做，手机端只能浏览。`,
      });
      return;
    }
    empty.createDiv({
      cls: "pd-mgr-empty-body",
      text: `「${this.plugin.settings.notesFolder}」里还没有论文笔记。导入 PDF 会复制 PDF、按模板建好笔记骨架并抽出资料；已经把 PDF 放进资料文件夹的话，用「扫描文件夹」补建。`,
    });
    const actions = empty.createDiv({ cls: "pd-mgr-empty-actions" });
    this.actionButton(actions, "导入 PDF", "file-plus", () => void pickAndEnqueue(this.plugin));
    this.plainButton(actions, "扫描文件夹", "folder-search", () => runScan(this.plugin));
  }

  private renderEmptyGroup(): void {
    const empty = this.listEl.createDiv({ cls: "pd-mgr-empty" });
    setIcon(empty.createDiv({ cls: "pd-mgr-empty-icon" }), "folder-open");
    empty.createDiv({ cls: "pd-mgr-empty-title", text: this.group === "" ? "所有论文都已分组" : "这个分组还是空的" });
    const target = `「${this.group}」`;
    empty.createDiv({
      cls: "pd-mgr-empty-body",
      text:
        this.group === ""
          ? "新导入的论文会先出现在这里。"
          : this.readOnly
            ? `回到「全部」，轻点论文行尾的「…」，在菜单里把它移到${target}。`
            : `回到「全部」，把论文拖到上面的分组标签上，或在行尾「…」里把它移到${target}。`,
    });
    const actions = empty.createDiv({ cls: "pd-mgr-empty-actions" });
    this.plainButton(actions, "查看全部", "library", () => this.selectGroup(null));
  }

  private renderEmptyFilter(): void {
    const empty = this.listEl.createDiv({ cls: "pd-mgr-empty" });
    setIcon(empty.createDiv({ cls: "pd-mgr-empty-icon" }), "search-x");
    empty.createDiv({ cls: "pd-mgr-empty-title", text: "没有匹配的论文" });
    empty.createDiv({ cls: "pd-mgr-empty-body", text: "换个关键词试试。" });
    const actions = empty.createDiv({ cls: "pd-mgr-empty-actions" });
    this.plainButton(actions, "清除搜索", "rotate-ccw", () => this.clearSearch());
  }

  // ── 行 ──────────────────────────────────────────────────────────────

  /** 一行：[选择模式的勾选圈] 主体（标题衬线最多两行 + 「作者 · 发表于 · 年 · 分组」）| 产物词 | 加入日期 | 「…」。
      桌面与触屏同一份 DOM，差别全在 CSS（触屏字号、「…」常显、手机收起右侧两格）。 */
  private renderRow(row: PaperRow, parent: HTMLElement): void {
    const selected = this.selected.has(row.path);
    const el = parent.createDiv({
      cls: `pd-mgr-row${selected ? " is-selected" : ""}`,
      attr: { role: "listitem" },
    });

    // 拖到左侧分组栏上即可归组（0.18.0 起行有盒子了，draggable 直接挂在行上）
    if (!this.readOnly) {
      el.setAttribute("draggable", "true");
      el.addEventListener("dragstart", (ev: DragEvent) => {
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
        attr: { role: "checkbox", "aria-checked": String(selected), "aria-label": `勾选 ${row.title}`, "aria-hidden": String(!this.selecting) },
      });
      if (selected) setIcon(check, "check");
    }

    const bits: string[] = [];
    if (row.authorLabel !== "") bits.push(row.authorLabel);
    if (row.venue !== "") bits.push(row.venue);
    if (row.year !== null) bits.push(String(row.year));
    const groupBit = this.group === null && row.group !== "" ? row.group : "";
    // 读屏：role=button 让子元素变成展示性内容，只念这一句合成标签
    const main = el.createDiv({
      cls: "pd-mgr-row-main",
      attr: { role: "button", tabindex: "0", "aria-label": [...new Set([row.displayTitle, row.title]), ...bits, groupBit, artsSummary(row.badges)].filter((s) => s !== "").join("，") },
    });
    main.createDiv({ cls: "pd-mgr-row-title", text: row.displayTitle });
    if (row.shortTitle !== "" && row.shortTitle !== row.title) {
      main.createDiv({ cls: "pd-mgr-row-full-title", text: row.title, attr: { title: row.title } });
    }
    const meta = main.createDiv({ cls: "pd-mgr-row-meta" });
    const metaBits = bits.length > 0 ? bits : ["还没补发表信息"];
    metaBits.forEach((text, i) => {
      if (i > 0) meta.createSpan({ cls: "pd-mgr-row-sep", text: "·" });
      meta.createSpan({ text });
    });
    if (groupBit !== "") {
      meta.createSpan({ cls: "pd-mgr-row-sep", text: "·" });
      meta.createSpan({ cls: "pd-mgr-row-group", text: groupBit });
    }

    // 产物：有才写，没有不占位（读屏靠上面那句摘要）
    const arts = el.createDiv({ cls: "pd-mgr-row-arts", attr: { "aria-hidden": "true" } });
    const have = ARTS.filter((a) => row.badges[a.field]);
    have.forEach((a, i) => {
      if (i > 0) arts.createSpan({ cls: "pd-mgr-row-sep", text: "·" });
      const span = arts.createSpan({ text: a.name });
      if (a.field === "translated" && row.badges.legacyTranslation) span.setAttribute("title", "译文在旧的独立译文笔记里");
    });

    el.createDiv({ cls: "pd-mgr-row-date", text: row.added === "" ? "" : row.added.slice(5) }).setAttribute("title", row.added);

    const more = el.createEl("button", {
      cls: "pd-mgr-more",
      attr: { type: "button", "aria-label": `更多操作：${row.title}` },
    });
    setIcon(more, "ellipsis");
    more.addEventListener("click", (ev: MouseEvent) => {
      ev.stopPropagation();
      this.showRowMenu(row, ev);
    });

    const activate = (ev: MouseEvent | KeyboardEvent): void => {
      const wantSelect = this.selecting || (ev instanceof MouseEvent && (ev.metaKey || ev.ctrlKey));
      if (wantSelect && !this.readOnly) {
        if (!this.selecting) this.setSelecting(true);
        // setSelecting 重画了列表，这一行的元素已换新；按路径找回来
        const fresh = this.listEl.querySelector<HTMLElement>(`.pd-mgr-row[data-path="${CSS.escape(row.path)}"]`) ?? el;
        this.toggleSelect(row, fresh);
        return;
      }
      void this.openRow(row);
    };
    el.setAttribute("data-path", row.path);
    el.addEventListener("click", (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest(".pd-mgr-more")) return;
      activate(ev);
    });
    main.addEventListener("keydown", (ev: KeyboardEvent) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      activate(ev);
    });
    el.addEventListener("contextmenu", (ev: MouseEvent) => {
      ev.preventDefault();
      this.showRowMenu(row, ev);
    });
  }

  // ── 打开与行菜单 ───────────────────────────────────────────────────

  private async openRow(row: PaperRow): Promise<void> {
    const file = this.fileFor(row);
    if (!file) {
      new Notice(`找不到文件：${row.path}`);
      return;
    }
    await this.app.workspace.getLeaf("tab").openFile(file);
  }

  // ── 行菜单 ──────────────────────────────────────────────────────────

  private showRowMenu(row: PaperRow, ev: MouseEvent): void {
    const file = this.fileFor(row);
    if (!file) {
      new Notice("笔记尚未同步到这台设备");
      return;
    }
    const pdf = row.pdfPath ? this.app.vault.getAbstractFileByPath(row.pdfPath) : null;
    const pdfFile = pdf instanceof TFile ? pdf : null;
    const fromContextMenu = ev.type === "contextmenu";

    const menu = new Menu();
    // 手机的菜单从底部弹出、离卡片很远，先写作用对象；iPad / 桌面菜单锚在点击处，不加
    if (this.phone) menu.addItem((i) => i.setTitle(row.title).setIsLabel(true));
    if (pdfFile) {
      menu.addItem((i) =>
        i
          .setTitle("打开 PDF")
          .setIcon("file-text")
          .onClick(() => void this.app.workspace.getLeaf("tab").openFile(pdfFile))
      );
    } else if (!fromContextMenu) {
      // 「…」按钮路径保留灰项并说明原因；长按 / 右键路径直接不列（HIG：不可用的项在上下文菜单里省掉）
      menu.addItem((i) =>
        i
          .setTitle(row.pdfPath ? "打开 PDF（尚未同步到这台设备）" : "打开 PDF（这篇没有 PDF）")
          .setIcon("file-text")
          .setDisabled(true)
      );
    }
    if (!this.readOnly) {
      menu.addItem((i) => i.setTitle("编辑简称…").setIcon("pencil").onClick(() => {
        new ShortTitleModal(this.app, row.title, row.shortTitle, async (value) => {
          await this.plugin.notes.setFrontmatter(file, { short_title: value || null });
          this.refresh();
        }).open();
      }));
      menu.addItem((i) =>
        i
          .setTitle("生成处理指令（本篇）")
          .setIcon("clipboard-list")
          .onClick(() => void generateInstructions(this.plugin, [file]))
      );
      menu.addItem((i) =>
        i.setTitle("重新抽取资料").setIcon("refresh-cw").onClick(() => runReextractForFile(this.plugin, file))
      );
    }
    // 分组：Obsidian 的 Menu 没有稳定的子菜单 API。桌面 / iPad 平铺成一段；
    // iPhone 的菜单从底部弹出、最高约六成屏，分组多于 2 个时改成两步（「移到分组…」再开一张）
    menu.addSeparator();
    const groups = this.groups();
    if (this.phone && groups.length > 2) {
      menu.addItem((i) =>
        i
          .setTitle("移到分组…")
          .setIcon("folder")
          .onClick(() => {
            // 等第一张菜单关掉再开第二张，否则两张叠在一起
            window.setTimeout(() => this.showMoveMenu(row, file, ev), 0);
          })
      );
    } else {
      this.addGroupItems(menu, row, file, groups);
    }
    if (row.group !== "") {
      menu.addItem((i) =>
        i.setTitle("移出分组").setIcon("folder-minus").onClick(() => void this.setGroup(file, ""))
      );
    }
    if (!(this.phone && groups.length > 2)) {
      menu.addItem((i) =>
        i
          .setTitle("新建分组并移入…")
          .setIcon("folder-plus")
          .onClick(() => this.promptNewGroup((name) => void this.setGroup(file, name)))
      );
    }
    // 系列（0.21.0）：只有已分组的论文才有；手机上同样走两步，免得菜单太长
    if (!this.readOnly && row.group !== "") {
      menu.addSeparator();
      const group = row.group;
      if (this.phone) {
        menu.addItem((i) =>
          i.setTitle("移到系列…").setIcon("list").onClick(() => {
            window.setTimeout(() => {
              const sub = new Menu();
              sub.addItem((x) => x.setTitle(`「${row.displayTitle}」移到`).setIsLabel(true));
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
      menu.addItem((i) =>
        i
          .setTitle("在 Finder 中显示")
          .setIcon("folder-open")
          .onClick(() => this.reveal(pdfFile ?? file))
      );
      menu.addSeparator();
      menu.addItem((i) => i.setTitle("删除论文…").setIcon("trash-2").onClick(() => this.confirmTrash(row, file)));
    }
    menu.showAtMouseEvent(ev);
  }

  /** 「移到「X」」一组：当前所在组用尾部勾号标出并禁用（这是动作不是选择器，已在的组不能再移）。 */
  private addGroupItems(menu: Menu, row: PaperRow, file: TFile, groups: string[]): void {
    for (const name of groups) {
      const on = row.group === name;
      menu.addItem((i) =>
        i
          .setTitle(`移到「${name}」`)
          .setIcon("folder")
          .setChecked(on)
          .setDisabled(on)
          .onClick(() => void this.setGroup(file, name))
      );
    }
  }

  /** iPhone 两步移组的第二张菜单：全部分组 + 新建。 */
  private showMoveMenu(row: PaperRow, file: TFile, ev: MouseEvent): void {
    const menu = new Menu();
    menu.addItem((i) => i.setTitle(`移动「${row.title}」到`).setIsLabel(true));
    this.addGroupItems(menu, row, file, this.groups());
    menu.addSeparator();
    menu.addItem((i) =>
      i
        .setTitle("新建分组并移入…")
        .setIcon("folder-plus")
        .onClick(() => this.promptNewGroup((name) => void this.setGroup(file, name)))
    );
    menu.showAtMouseEvent(ev);
  }

  /** 有 PDF 就定位 PDF，否则定位笔记本身。 */
  private reveal(file: TFile): void {
    const base = this.plugin.vaultPath;
    if (base === "") {
      new Notice("拿不到库的绝对路径，没法在 Finder 里定位。");
      return;
    }
    if (!revealInFinder(`${base}/${file.path}`)) {
      new Notice("拿不到 Electron shell，没法在 Finder 里定位。");
    }
  }

  // ── 任务行（并行时可能同时有多项在跑）─────────────────────────────

  private renderTasks(): void {
    const snapshot: JobsSnapshot = this.plugin.jobs.snapshot();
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
        text: running.step === "" ? "准备中…" : running.step,
      });
      const startedAt = running.startedAt ?? Date.now();
      const timeEl = item.body.createSpan({
        cls: "pd-mgr-task-time",
        text: formatElapsed(Date.now() - startedAt),
      });
      this.elapsed.push({ el: timeEl, from: startedAt });
    }

    for (const queued of snapshot.queued) {
      const item = this.taskRow(queued.key, queued.title, false);
      item.body.createSpan({ cls: "pd-mgr-task-step", text: "排队中" });
    }
  }

  private taskRow(key: string, title: string, running: boolean): { body: HTMLElement } {
    const el = this.tasksEl.createDiv({ cls: `pd-mgr-task${running ? " is-running" : ""}` });
    const dot = el.createSpan({ cls: "pd-mgr-task-dot" });
    setIcon(dot, running ? "loader" : "clock");
    el.createSpan({ cls: "pd-mgr-task-title", text: title });
    const body = el.createSpan({ cls: "pd-mgr-task-body" });
    const cancel = el.createEl("button", {
      cls: "pd-mgr-task-cancel",
      attr: { type: "button", "aria-label": `取消「${title}」` },
    });
    setIcon(cancel, "x");
    cancel.addEventListener("click", () => {
      if (!this.plugin.jobs.cancelJob(key)) new Notice("这项任务已经结束了。");
    });
    return { body };
  }

  /** 只改耗时文本节点，避免每秒重画整条任务栏（重画会打断鼠标悬停）。 */
  private tickElapsed(): void {
    for (const item of this.elapsed) item.el.setText(formatElapsed(Date.now() - item.from));
  }
}
