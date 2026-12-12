/* src/core/instructions.ts 的单测：小节解析、占位符替换、按任务与论文拼接。 */

import test from "node:test";
import assert from "node:assert/strict";
import { TASKS, assembleInstructions, fillPlaceholders, parsePromptNote } from "../src/core/instructions.ts";
import type { PaperVars } from "../src/core/instructions.ts";

const NOTE = `---
tags: [提示词]
---

开头这段不属于任何小节。

## 总则

库根是 X。

## 导入

读 〈PDF路径〉 前两页，写进 〈笔记路径〉，今天是 〈今天〉。

## 翻译

读 〈正文路径〉，图表见 〈图表清单〉。

\`\`\`
## 这不是标题，在代码块里
\`\`\`

## 批处理规则

篇间并行。

## 验收清单

- 小节顺序对吗
`;

const paper: PaperVars = {
  title: "MossQuill",
  notePath: "Papers/Notes/MossQuill.md",
  materialFolder: "Papers/Materials/MossQuill",
  pdfPath: "Papers/Materials/MossQuill/MossQuill.pdf",
  textPath: "Papers/Materials/MossQuill/正文.txt",
  figuresPath: "Papers/Materials/MossQuill/图表.json",
};

test("parsePromptNote：按二级标题切段，代码块里的 ## 不算，frontmatter 与开头丢弃", () => {
  const s = parsePromptNote(NOTE);
  assert.deepEqual([...s.keys()], ["总则", "导入", "翻译", "批处理规则", "验收清单"]);
  assert.equal(s.get("总则"), "库根是 X。");
  assert.ok(s.get("翻译")?.includes("## 这不是标题"));
});

test("fillPlaceholders：七个占位符全部替换", () => {
  const out = fillPlaceholders("〈标题〉|〈笔记路径〉|〈资料目录〉|〈PDF路径〉|〈正文路径〉|〈图表清单〉|〈今天〉", paper, "2026-09-10");
  assert.equal(
    out,
    "MossQuill|Papers/Notes/MossQuill.md|Papers/Materials/MossQuill|Papers/Materials/MossQuill/MossQuill.pdf|Papers/Materials/MossQuill/正文.txt|Papers/Materials/MossQuill/图表.json|2026-09-10"
  );
});

test("assembleInstructions：单篇不带批处理规则，任务按 TASKS 顺序，缺的小节记下来", () => {
  const r = assembleInstructions({
    sections: parsePromptNote(NOTE),
    papers: [paper],
    tasks: ["translate", "import", "explain"],
    today: "2026-09-10",
  });
  assert.deepEqual(r.missingTaskSections, ["讲解"]);
  assert.deepEqual(r.missingCommonSections, []);
  assert.ok(r.text.startsWith("库根是 X。"));
  assert.ok(!r.text.includes("篇间并行"));
  const importAt = r.text.indexOf("## 导入");
  const translateAt = r.text.indexOf("## 翻译");
  assert.ok(importAt > 0 && translateAt > importAt, "导入在翻译前");
  assert.ok(r.text.includes("今天是 2026-09-10"));
  assert.ok(r.text.includes("# 论文 1：MossQuill"));
  assert.ok(r.text.trimEnd().endsWith("- 小节顺序对吗"));
  assert.ok(!r.text.includes("〈"), "不该残留占位符");
});

test("assembleInstructions：多篇带批处理规则，每篇一块", () => {
  const second: PaperVars = { ...paper, title: "Reed-Atlas", notePath: "Papers/Notes/Reed-Atlas.md" };
  const r = assembleInstructions({
    sections: parsePromptNote(NOTE),
    papers: [paper, second],
    tasks: ["import"],
    today: "2026-09-10",
  });
  assert.ok(r.text.includes("篇间并行"));
  assert.ok(r.text.includes("# 论文 1：MossQuill") && r.text.includes("# 论文 2：Reed-Atlas"));
  assert.ok(r.text.includes("本次共 2 篇论文"));
});

test("TASKS：默认勾选导入 / 翻译 / 讲解", () => {
  assert.deepEqual(
    TASKS.filter((t) => t.defaultOn).map((t) => t.id),
    ["import", "translate", "explain"]
  );
});
