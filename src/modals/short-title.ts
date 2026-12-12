import { Modal, Setting } from "obsidian";
import type { App, ButtonComponent } from "obsidian";
import { normalizeShortTitle } from "../core/manager-model.ts";

/** 保存成功后才关闭；失败保留用户输入，允许重试。 */
export class ShortTitleModal extends Modal {
  private paperTitle: string;
  private initial: string;
  private save: (value: string) => Promise<void>;

  constructor(app: App, paperTitle: string, initial: string, save: (value: string) => Promise<void>) {
    super(app);
    this.paperTitle = paperTitle;
    this.initial = initial;
    this.save = save;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass("pd-group-modal");
    contentEl.createEl("h3", { text: "编辑简称" });
    contentEl.createEl("p", { text: this.paperTitle, cls: "pd-group-modal-body" });
    const error = contentEl.createDiv({ cls: "pd-group-modal-error" });
    error.hide();
    let value = this.initial;
    let saving = false;
    let saveButton: ButtonComponent;
    const submit = async (): Promise<void> => {
      if (saving) return;
      saving = true;
      error.hide();
      saveButton.setDisabled(true);
      try {
        await this.save(normalizeShortTitle(value));
        this.close();
      } catch (e) {
        error.setText(`保存失败：${e instanceof Error ? e.message : String(e)}`);
        error.show();
      } finally {
        saving = false;
        saveButton.setDisabled(false);
      }
    };
    new Setting(contentEl)
      .setName("简称")
      .setDesc("用于列表展示和搜索；留空恢复显示论文全名。")
      .addText((text) => {
        text.setValue(value).onChange((v) => { value = v; error.hide(); });
        text.inputEl.setAttribute("aria-label", "论文简称");
        text.inputEl.addEventListener("keydown", (ev: KeyboardEvent) => {
          if (ev.key === "Enter" && !ev.isComposing) {
            ev.preventDefault();
            void submit();
          }
        });
        window.setTimeout(() => { text.inputEl.focus(); text.inputEl.select(); }, 40);
      });
    const buttons = new Setting(contentEl);
    buttons.addButton((b) => b.setButtonText("取消").onClick(() => this.close()));
    buttons.addButton((b) => {
      saveButton = b;
      b.setButtonText("保存").setCta().onClick(() => void submit());
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
