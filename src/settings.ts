/* 设置项与设置页。全部文案中文。写 DOM 只用 createEl / setText，绝不 innerHTML。
   0.9.0 起没有任何模型相关设置：插件只管文件与素材，文字工作由 Claude 直接读库完成。 */

import { PluginSettingTab, Setting } from "obsidian";
import type { App } from "obsidian";
import type PaperDeskPlugin from "./plugin.ts";

export interface PaperDeskSettings {
  /** 论文笔记文件夹（库内相对路径） */
  notesFolder: string;
  /** 论文笔记模板 */
  templatePath: string;
  /** 资料文件夹：每篇论文一个子文件夹，放 PDF、正文.txt、图表.json、fig-N.png */
  materialsFolder: string;
  /** 给 Claude 的提示词笔记，按 `## ` 小节取段 */
  promptNotePath: string;
  /** 回收目录：删除论文时笔记与资料文件夹移到这里（库的规则：不直接删文件） */
  trashFolder: string;
  /** 上次生成指令时勾的任务 id */
  lastTasks: string[];
  /** 图表截图的渲染倍率 */
  imageScale: number;
  /** 管理界面的分组，按显示顺序；论文归属写在各自笔记的 `group` 属性里 */
  groups: string[];
  /** 各分组内系列的显示顺序（0.21.0），键是分组名；论文归属写在笔记的 `series` 属性里 */
  series: Record<string, string[]>;
}

export const DEFAULT_SETTINGS: PaperDeskSettings = {
  notesFolder: "Papers/Notes",
  templatePath: "Papers/template.md",
  materialsFolder: "Papers/Materials",
  promptNotePath: "Papers/processing-prompt.md",
  trashFolder: "Papers/Trash",
  lastTasks: ["import", "translate", "explain"],
  imageScale: 4,
  groups: [],
  series: {},
};

export class PaperDeskSettingTab extends PluginSettingTab {
  private plugin: PaperDeskPlugin;

  constructor(app: App, plugin: PaperDeskPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("pd-settings");

    this.section("库内位置");

    this.text(
      "论文笔记文件夹",
      "论文笔记写进这个文件夹（旧/ 之类的子文件夹不归插件管）。",
      () => this.plugin.settings.notesFolder,
      (v) => (this.plugin.settings.notesFolder = v.trim() || DEFAULT_SETTINGS.notesFolder)
    );

    this.text(
      "论文笔记模板",
      "新建笔记时套用的模板文件；属性顺序以模板为准。",
      () => this.plugin.settings.templatePath,
      (v) => (this.plugin.settings.templatePath = v.trim() || DEFAULT_SETTINGS.templatePath)
    );

    this.text(
      "资料文件夹",
      "每篇论文一个子文件夹：<标题>.pdf、正文.txt、图表.json、fig-N.png。导入时自动建好并抽取。",
      () => this.plugin.settings.materialsFolder,
      (v) => (this.plugin.settings.materialsFolder = v.trim() || DEFAULT_SETTINGS.materialsFolder)
    );

    this.text(
      "提示词笔记",
      "「生成处理指令」按这篇笔记的二级小节取段（导入 / 翻译 / 讲解 / 概括 / 问答 / 发表信息 / 总则 / 批处理规则 / 验收清单）。",
      () => this.plugin.settings.promptNotePath,
      (v) => (this.plugin.settings.promptNotePath = v.trim() || DEFAULT_SETTINGS.promptNotePath)
    );

    this.text(
      "回收目录",
      "删除论文时，笔记和它的资料文件夹一起移到这里，不直接删除；清空由你自己做。",
      () => this.plugin.settings.trashFolder,
      (v) => (this.plugin.settings.trashFolder = v.trim() || DEFAULT_SETTINGS.trashFolder)
    );

    this.section("素材");

    this.number(
      "截图倍率",
      "导入时从 PDF 里截图表的渲染倍率，4 表示 PDF 的 1pt 渲染成 4px（整页约 2400px 宽）。" +
        "低于 3 在高分屏上会发虚；调大更清晰，也更占空间。改后对之后导入的论文生效，旧的用「重新抽取资料」。",
      1,
      6,
      () => this.plugin.settings.imageScale,
      (v) => (this.plugin.settings.imageScale = v),
      0.5
    );
  }

  private section(title: string): void {
    this.containerEl.createEl("h3", { text: title, cls: "pd-settings-section" });
  }

  private text(name: string, desc: string, get: () => string, set: (v: string) => void): void {
    new Setting(this.containerEl)
      .setName(name)
      .setDesc(desc)
      .addText((text) =>
        text.setValue(get()).onChange(async (value) => {
          set(value);
          await this.plugin.saveSettings();
        })
      );
  }

  private number(
    name: string,
    desc: string,
    min: number,
    max: number,
    get: () => number,
    set: (v: number) => void,
    step = 1
  ): void {
    new Setting(this.containerEl)
      .setName(name)
      .setDesc(desc)
      .addSlider((slider) =>
        slider
          .setLimits(min, max, step)
          .setValue(get())
          .setDynamicTooltip()
          .onChange(async (value) => {
            set(value);
            await this.plugin.saveSettings();
          })
      );
  }
}
