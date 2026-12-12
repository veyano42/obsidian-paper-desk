/* 功能注册总表。

   加一个功能就两步：
   1. 新建 `src/features/<name>.ts`，导出 `export function registerXxx(plugin: PaperDeskPlugin): void`，
      在里面 `plugin.addCommand({...})` / `plugin.registerView(...)`。
   2. 在本文件 import 它，并在 registerFeatures 里加一行调用。

   本文件之外不要再有第二处注册命令的地方，方便一眼看全插件提供了什么。 */

import { Platform } from "obsidian";
import type PaperDeskPlugin from "../plugin.ts";

import { registerImport } from "./import.ts";
import { registerScan } from "./scan.ts";
import { registerMaterial } from "./material.ts";
import { registerManager } from "./manager.ts";
import { registerSelfCheck } from "./selfcheck.ts";

export function registerFeatures(plugin: PaperDeskPlugin): void {
  // 手机端（0.11.0）只有论文管理界面：浏览论文库、打开笔记与 PDF。
  // 导入 / 扫描 / 抽取 / 自检都要 Electron 文件选择器或 node 文件系统，手机上没有，
  // 命令也不注册，免得出现在命令面板里点了报错。
  if (Platform.isMobile) {
    registerManager(plugin);
    return;
  }
  registerImport(plugin);
  registerScan(plugin);
  registerMaterial(plugin);
  // 0.9.0 起不再有调模型的功能（补发表信息 / 翻译 / 概括 / 讲解 / 问答已删除，
  // 由 Claude 按库里的《论文处理提示词》直接读库完成）。
  registerManager(plugin);
  registerSelfCheck(plugin);
}
