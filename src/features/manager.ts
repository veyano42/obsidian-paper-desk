/* 论文管理界面：注册主区域的 ItemView、命令与左侧 ribbon 图标。

   面板本体在 src/views/manager-view.ts。这里只负责「把叶子拉起来」：
   已经开着就聚焦，没开就在主区域新开一个（不抢右侧栏，问答面板还在那儿）。

   0.13.3：打开路径每一步都记日志，失败时把错误落盘并弹 Notice——
   视图创建失败时 Obsidian 只在控制台报一行，用户看不到，日志文件是唯一证据。 */

import { Notice } from "obsidian";
import type { WorkspaceLeaf } from "obsidian";
import type PaperDeskPlugin from "../plugin.ts";
import { logError, logInfo } from "../services/log.ts";
import { MANAGER_VIEW_TYPE, ManagerView } from "../views/manager-view.ts";
import { deskId } from "../core/desk-icons.ts";

export function registerManager(plugin: PaperDeskPlugin): void {
  plugin.registerView(MANAGER_VIEW_TYPE, (leaf: WorkspaceLeaf) => {
    logInfo("manager", "视图工厂被调用");
    try {
      return new ManagerView(leaf, plugin);
    } catch (e) {
      logError("manager", "ManagerView 构造失败", e);
      throw e;
    }
  });

  plugin.addCommand({
    id: "open-manager",
    name: "打开论文管理",
    callback: () => {
      void activateManagerView(plugin, "command");
    },
  });

  plugin.addRibbonIcon(deskId("papers"), "打开论文管理", () => {
    void activateManagerView(plugin, "ribbon");
  });
}

/** 已开则聚焦，未开则在主区域新建一个标签页。 */
async function activateManagerView(plugin: PaperDeskPlugin, via: string): Promise<void> {
  const { workspace } = plugin.app;
  try {
    const existing = workspace.getLeavesOfType(MANAGER_VIEW_TYPE)[0] ?? null;
    logInfo("manager", "打开论文管理：开始", { via, existing: existing !== null, layoutReady: workspace.layoutReady });
    if (existing) {
      await workspace.revealLeaf(existing);
      logInfo("manager", "打开论文管理：已聚焦既有叶子");
      return;
    }
    const leaf = workspace.getLeaf("tab");
    logInfo("manager", "打开论文管理：已建叶子", { parent: leaf.parent?.constructor?.name ?? null });
    await leaf.setViewState({ type: MANAGER_VIEW_TYPE, active: true });
    logInfo("manager", "打开论文管理：setViewState 完成", { viewType: leaf.view?.getViewType?.() ?? null });
    await workspace.revealLeaf(leaf);
    logInfo("manager", "打开论文管理：完成");
  } catch (e) {
    logError("manager", "打开论文管理失败", e, { via });
    const msg = e instanceof Error ? e.message : String(e);
    new Notice(`论文管理打开失败：${msg}\n详情见日志 ~/.cache/paper-desk/paper-desk.log`, 12000);
  }
}
