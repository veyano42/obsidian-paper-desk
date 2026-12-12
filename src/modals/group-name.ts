/* 分组用的两个小对话框：起名 / 改名，以及删除前的确认。
   Obsidian 没有自带的 prompt / confirm，只能用 Modal 拼。
   写 DOM 只用 createEl / setText；名字是用户输入，同样不可信。 */

import { Modal, Setting } from "obsidian";
import type { App } from "obsidian";

export interface GroupNameOptions {
  title: string;
  /** 输入框的初始值（改名时是旧名） */
  initial?: string;
  /** 主按钮文字 */
  submitLabel?: string;
  /** 输入框的名字，默认「分组名」（0.21.0 起系列也用这个框） */
  fieldLabel?: string;
  /** 已存在的分组名，用于拦重名（改名时应把自己排除在外） */
  taken?: string[];
  onSubmit(name: string): void;
}

export class GroupNameModal extends Modal {
  private options: GroupNameOptions;
  private value: string;

  constructor(app: App, options: GroupNameOptions) {
    super(app);
    this.options = options;
    this.value = options.initial ?? "";
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass("pd-group-modal");
    contentEl.createEl("h3", { text: this.options.title });

    const errorEl = contentEl.createDiv({ cls: "pd-group-modal-error" });
    errorEl.hide();

    let inputEl: HTMLInputElement | null = null;
    new Setting(contentEl).setName(this.options.fieldLabel ?? "分组名").addText((text) => {
      inputEl = text.inputEl;
      text.setValue(this.value).onChange((v) => {
        this.value = v;
        errorEl.hide();
      });
      text.inputEl.addEventListener("keydown", (ev: KeyboardEvent) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          submit();
        }
      });
    });

    const submit = (): void => {
      const name = this.value.trim();
      if (name === "") {
        errorEl.setText(`${this.options.fieldLabel ?? "分组名"}不能为空。`);
        errorEl.show();
        return;
      }
      if ((this.options.taken ?? []).includes(name)) {
        errorEl.setText(`已经有一个叫「${name}」的了。`);
        errorEl.show();
        return;
      }
      this.close();
      this.options.onSubmit(name);
    };

    new Setting(contentEl)
      .addButton((b) => b.setButtonText("取消").onClick(() => this.close()))
      .addButton((b) =>
        b
          .setButtonText(this.options.submitLabel ?? "确定")
          .setCta()
          .onClick(submit)
      );

    // Modal 打开时焦点在容器上，延一拍再聚焦输入框，选中旧名方便直接覆盖
    window.setTimeout(() => {
      inputEl?.focus();
      inputEl?.select();
    }, 40);
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export interface ConfirmOptions {
  title: string;
  body: string;
  /** 主按钮文字（破坏性动作用红色） */
  confirmLabel?: string;
  danger?: boolean;
  onConfirm(): void;
}

export class ConfirmModal extends Modal {
  private options: ConfirmOptions;

  constructor(app: App, options: ConfirmOptions) {
    super(app);
    this.options = options;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass("pd-group-modal");
    contentEl.createEl("h3", { text: this.options.title });
    contentEl.createEl("p", { text: this.options.body, cls: "pd-group-modal-body" });
    new Setting(contentEl)
      .addButton((b) => b.setButtonText("取消").onClick(() => this.close()))
      .addButton((b) => {
        b.setButtonText(this.options.confirmLabel ?? "确定").onClick(() => {
          this.close();
          this.options.onConfirm();
        });
        if (this.options.danger) b.setWarning();
        else b.setCta();
      });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
