/* 按序 upsert 与问答落笔（SPEC §10.6）。 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  QA_SECTION,
  SECTION_ORDER,
  findSection,
  formatQaTurn,
  scanHeadings,
  upsertOrderedSection,
} from "../src/core/sections.ts";

const FM = "---\ntitle: 论文\n---\n";

/** 小节标题在结果里的出现顺序（只看 `## `） */
function order(md: string): string[] {
  return scanHeadings(md)
    .filter((h) => h.level === 2)
    .map((h) => h.text);
}

test("SECTION_ORDER 就是规格里的五个小节（0.8.0 起含「讲解」）", () => {
  assert.deepEqual([...SECTION_ORDER], ["摘要", "讲解", "章节概括", "中文译文", "问答"]);
  assert.equal(QA_SECTION, "问答");
});

// ── findSection / scanHeadings ─────────────────────────────────────────

test("findSection：到下一个同级或更高级标题为止，内部 ### 不算终点", () => {
  const md = `${FM}\n## 摘要\n\n一段。\n\n### 子标题\n\n还是摘要里的。\n\n## 参考\n\n别的。\n`;
  const r = findSection(md, "摘要");
  assert.ok(r);
  assert.ok(md.slice(r.start, r.end).includes("### 子标题"));
  assert.ok(!md.slice(r.start, r.end).includes("## 参考"));
  assert.equal(findSection(md, "不存在"), null);
});

test("scanHeadings / findSection：代码围栏里的 `## ` 不算标题", () => {
  const md = `${FM}\n## 摘要\n\n\`\`\`bash\n## 这是注释\n# 也是\n\`\`\`\n\n收尾。\n\n## 问答\n\n一轮。\n`;
  assert.deepEqual(order(md), ["摘要", "问答"]);
  const r = findSection(md, "摘要");
  assert.ok(r);
  assert.ok(md.slice(r.start, r.end).includes("## 这是注释"), "围栏里的行留在摘要小节里");
});

// ── 按序插入 ───────────────────────────────────────────────────────────

test("空笔记：直接落一个小节，不留多余空行", () => {
  assert.equal(upsertOrderedSection("", "问答", "一轮。"), "## 问答\n\n一轮。\n");
});

test("只有 frontmatter：小节接在 frontmatter 之后", () => {
  const out = upsertOrderedSection(FM, "摘要", "摘要正文。");
  assert.equal(out, "---\ntitle: 论文\n---\n\n## 摘要\n\n摘要正文。\n");
});

test("只有摘要：讲解与概括插到摘要之后，译文与问答依次排在更后面", () => {
  let md = `${FM}\n## 摘要\n\n原文摘要。\n`;
  md = upsertOrderedSection(md, "问答", "### 问：甲\n\n乙。");
  md = upsertOrderedSection(md, "章节概括", "### 1 引言\n两句话。");
  md = upsertOrderedSection(md, "中文译文", "### 1 引言\n译文。");
  md = upsertOrderedSection(md, "讲解", "### 核心思路一句话\n一句话。");
  assert.deepEqual(order(md), ["摘要", "讲解", "章节概括", "中文译文", "问答"]);
  assert.ok(md.includes("原文摘要。"), "原有内容不动");
});

// ── 讲解的落位（SPEC §10.9）────────────────────────────────────────────

test("讲解已在而插概括：概括排在讲解之后、译文之前", () => {
  const md = `${FM}\n## 摘要\n\n原文摘要。\n\n## 讲解\n\n### 核心思路一句话\n\n一句话。\n\n## 中文译文\n\n译文。\n`;
  const out = upsertOrderedSection(md, "章节概括", "### 1 引言\n概括。");
  assert.deepEqual(order(out), ["摘要", "讲解", "章节概括", "中文译文"]);
  assert.ok(out.includes("一句话。\n\n## 章节概括\n\n### 1 引言\n概括。\n\n## 中文译文"));
});

test("概括已在而插讲解：讲解夹在摘要与概括之间", () => {
  const md = `${FM}\n## 摘要\n\n原文摘要。\n\n## 章节概括\n\n### 1 引言\n\n概括。\n`;
  const out = upsertOrderedSection(md, "讲解", "### 核心思路一句话\n一句话。");
  assert.deepEqual(order(out), ["摘要", "讲解", "章节概括"]);
  assert.ok(out.includes("原文摘要。\n\n## 讲解\n\n### 核心思路一句话\n一句话。\n\n## 章节概括"));
});

test("只有问答：讲解插在问答之前（前面一个都不存在时往后找锚点）", () => {
  const md = `${FM}\n## 问答\n\n### 问：甲\n\n乙。\n`;
  const out = upsertOrderedSection(md, "讲解", "### 核心思路一句话\n一句话。");
  assert.deepEqual(order(out), ["讲解", "问答"]);
});

test("讲解重跑：整段替换，其他小节不动", () => {
  const md = `${FM}\n## 摘要\n\n摘要。\n\n## 讲解\n\n旧讲解。\n\n## 章节概括\n\n概括。\n`;
  const out = upsertOrderedSection(md, "讲解", "### 核心思路一句话\n新讲解。", "replace");
  assert.deepEqual(order(out), ["摘要", "讲解", "章节概括"]);
  assert.ok(out.includes("## 讲解\n\n### 核心思路一句话\n新讲解。\n\n## 章节概括"));
  assert.ok(!out.includes("旧讲解"));
});

test("译文已在而插概括：夹在摘要与译文之间", () => {
  const md = `${FM}\n## 摘要\n\n原文摘要。\n\n## 中文译文\n\n### 1 引言\n\n译文。\n`;
  const out = upsertOrderedSection(md, "章节概括", "### 1 引言\n概括。");
  assert.deepEqual(order(out), ["摘要", "章节概括", "中文译文"]);
  assert.ok(out.includes("## 章节概括\n\n### 1 引言\n概括。\n\n## 中文译文"));
});

test("问答已在而插译文：译文排在问答之前（前面的小节都不存在）", () => {
  const md = `${FM}\n## 问答\n\n### 问：甲\n\n乙。\n`;
  const out = upsertOrderedSection(md, "中文译文", "译文正文。");
  assert.deepEqual(order(out), ["中文译文", "问答"]);
  assert.ok(out.includes("译文正文。\n\n## 问答"));
});

test("用户自己加的小节内容不动：新小节紧跟在前一个存在的插件小节之后", () => {
  const md = `${FM}\n## 摘要\n\n原文摘要。\n\n## 我的笔记\n\n随手写的。\n`;
  // 前面存在的插件小节只有摘要，所以问答落在摘要之后、用户小节之前
  const out = upsertOrderedSection(md, "问答", "### 问：甲\n\n乙。");
  assert.deepEqual(order(out), ["摘要", "问答", "我的笔记"]);
  assert.ok(out.includes("## 我的笔记\n\n随手写的。"), "用户小节原样保留");

  const out2 = upsertOrderedSection(md, "章节概括", "概括。");
  assert.deepEqual(order(out2), ["摘要", "章节概括", "我的笔记"]);
  assert.ok(out2.includes("随手写的。"));
});

test("插件小节被用户小节隔开时，仍插在前一个插件小节之后", () => {
  const md = `${FM}\n## 摘要\n\n原文摘要。\n\n## 我的笔记\n\n随手写的。\n\n## 问答\n\n### 问：甲\n\n乙。\n`;
  const out = upsertOrderedSection(md, "中文译文", "译文。");
  assert.deepEqual(order(out), ["摘要", "中文译文", "我的笔记", "问答"]);
});

test("正文里有含 `## ` 的代码块时，边界判定不被带偏", () => {
  const md = `${FM}\n## 摘要\n\n\`\`\`\n## 中文译文\n\`\`\`\n\n真的摘要。\n`;
  const out = upsertOrderedSection(md, "中文译文", "译文正文。");
  assert.deepEqual(order(out), ["摘要", "中文译文"]);
  assert.ok(out.includes("```\n## 中文译文\n```"), "围栏里的假标题原样保留");
  assert.ok(out.includes("真的摘要。\n\n## 中文译文\n\n译文正文。"));
});

// ── 替换与追加 ─────────────────────────────────────────────────────────

test("replace：整段替换，其他小节不动", () => {
  const md = `${FM}\n## 摘要\n\n旧摘要。\n\n## 章节概括\n\n旧概括。\n\n## 参考\n\n别动我。\n`;
  const out = upsertOrderedSection(md, "章节概括", "新概括。", "replace");
  assert.ok(out.includes("## 章节概括\n\n新概括。\n\n## 参考"));
  assert.ok(!out.includes("旧概括"));
  assert.ok(out.includes("旧摘要。") && out.includes("别动我。"));
  assert.ok(out.startsWith("---\ntitle: 论文\n---"));
});

test("append：追加到小节末尾，已有内容保留", () => {
  const md = `${FM}\n## 问答\n\n### 问：第一问\n\n第一答。\n\n## 参考\n\n别动我。\n`;
  const out = upsertOrderedSection(md, "问答", "### 问：第二问\n\n第二答。", "append");
  assert.ok(out.includes("第一答。\n\n### 问：第二问\n\n第二答。\n\n## 参考"));
  assert.equal(out.match(/## 问答/g)?.length, 1, "不重复写标题");
});

test("append：小节不存在时按序新建", () => {
  const md = `${FM}\n## 摘要\n\n原文摘要。\n`;
  const out = upsertOrderedSection(md, "问答", "### 问：甲\n\n乙。", "append");
  assert.ok(out.includes("## 问答\n\n### 问：甲\n\n乙。"));
  assert.deepEqual(order(out), ["摘要", "问答"]);
});

// ── 问答落笔格式 ───────────────────────────────────────────────────────

test("formatQaTurn：短问题只写标题行", () => {
  assert.equal(formatQaTurn("这篇的主要贡献是什么？", "贡献有三点。"), "### 问：这篇的主要贡献是什么？\n\n贡献有三点。");
});

test("formatQaTurn：超过 60 字截断加省略号，问题全文另起一段", () => {
  const q = "问".repeat(75);
  const out = formatQaTurn(q, "答。");
  const head = out.split("\n")[0];
  assert.equal(head, `### 问：${"问".repeat(60)}…`);
  assert.ok(out.includes(`\n\n${q}\n\n答。`), "被截断时补上问题全文");
});

test("formatQaTurn：多行问题的标题只取首行，全文照写", () => {
  const out = formatQaTurn("第一行问题\n第二行补充", "答。");
  assert.equal(out.split("\n")[0], "### 问：第一行问题");
  assert.ok(out.includes("第一行问题\n第二行补充"));
});

test("formatQaTurn：回答里的标题整体降到 #### 起，不出现 ## / ###", () => {
  const out = formatQaTurn("问", "## 结论\n\n正文。\n\n### 细节\n\n更细。");
  assert.ok(out.includes("#### 结论"));
  assert.ok(out.includes("##### 细节"));
  const heads = scanHeadings(out).filter((h) => h.level <= 3);
  assert.deepEqual(
    heads.map((h) => h.text),
    ["问：问"],
    "小节里除了这一轮的 `### 问：…` 不该有更浅的标题"
  );
});

test("formatQaTurn：回答开头的 `# 标题` 不被吞掉（与译文降级的区别）", () => {
  const out = formatQaTurn("问", "# 要点\n\n正文。");
  assert.ok(out.includes("#### 要点"));
  assert.ok(out.includes("正文。"));
});

test("formatQaTurn：空回答只留问题行", () => {
  assert.equal(formatQaTurn("问", "   "), "### 问：问");
});
