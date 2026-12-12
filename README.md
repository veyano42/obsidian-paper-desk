# Paper Desk

[中文说明](#中文说明) · [MIT](LICENSE) · Obsidian 1.5+

Paper Desk turns an academic PDF into a linked Markdown note and a folder of reading materials. Search your library, sort by publication year, and group papers into series. On mobile, open a note or its PDF from the same library.

The interface and the example prompts are in Simplified Chinese. PDF extraction runs locally. Paper Desk can prepare instructions for a separate assistant, but it never sends your papers to a model.

## Try it

1. Download the repository ZIP and extract it. Copy [manifest.json](manifest.json), [main.js](main.js) and [styles.css](styles.css) into `.obsidian/plugins/paper-desk/` in your vault. Use your own configuration directory if it differs.
2. Reload Obsidian and enable **Paper Desk** under **Settings → Community plugins**.
3. On desktop, run **导入论文 PDF** from the command palette and select a PDF with a text layer. Run **打开论文管理** to find the new note, open the source PDF or assign a group.

By default, notes go in `Papers/Notes/`. Each folder under `Papers/Materials/` holds a copy of the PDF, page-marked text, a figure index and extracted images. Check figures against the original PDF, especially for multi-column layouts. Set alternative paths in the plugin settings before importing into an existing library.

## Optional reading prompts

Copy [the prompt note](docs/processing-prompt.md) to `Papers/processing-prompt.md`. You can also customize [the note template](docs/template.md) at `Papers/template.md`. The plugin includes a built-in fallback template.

Open a paper note and run **生成当前论文的处理指令**. Choose tasks such as translation, section summaries or questions. Paper Desk copies the instructions to your clipboard and saves a copy in the materials folder. Review the paths and permissions before sharing the instructions or granting an assistant access to your files.

## 中文说明

Paper Desk 是一个 Obsidian 论文管理插件。桌面端可导入 PDF、提取正文与图表、生成笔记并按分组和系列整理论文。移动端可浏览、搜索和打开笔记与 PDF。

1. 下载仓库 ZIP 并解压。把根目录的 `manifest.json`、`main.js`、`styles.css` 放进笔记库的 `.obsidian/plugins/paper-desk/`。
2. 重启 Obsidian，在「设置 → 第三方插件」启用 Paper Desk。已有论文库的用户请先在插件设置中确认路径。
3. 在命令面板运行「导入论文 PDF」，选取有文字层的 PDF，再用「打开论文管理」查看结果。自动裁剪的图表需要对照原文核实。

默认笔记目录为 `Papers/Notes/`，PDF 副本、正文与图表保存在 `Papers/Materials/`。可将[笔记模板](docs/template.md)放到 `Papers/template.md`，也可以使用内置模板。

如需辅助阅读，将[提示词笔记](docs/processing-prompt.md)放到 `Papers/processing-prompt.md`，在论文笔记中运行「生成当前论文的处理指令」。指令会复制到剪贴板，并在资料目录留存一份。插件本身不会调用模型。交给外部助手前，请检查指令中的路径和文件访问权限。

## Development

Use Node.js 24 and npm. Edit TypeScript in `src/` and styles in `src/styles/`. Commit the generated `main.js` and `styles.css` alongside the source.

```sh
npm ci
npm run verify
```

The tests include anonymized page geometry. Optional PDF integration tests run when you put multi-page research PDFs with text and figures in the ignored `fixtures/` directory.

To install a development build, set `PAPER_DESK_VAULT` to the path of a test vault and run `npm run deploy`. The default configuration directory is `.obsidian`. Override it with `PAPER_DESK_CONFIG_DIRS` (comma-separated) or use a local, untracked `deploy.local.json` file.

```json
{
  "vault": "/path/to/test-vault",
  "configDirs": [".obsidian"]
}
```
