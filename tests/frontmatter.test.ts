import test from "node:test";
import assert from "node:assert/strict";
import {
  frontmatterEnd,
  linkTargetFromPath,
  remainingPlaceholders,
  replaceFigurePlaceholders,
  safeTitle,
} from "../src/core/frontmatter.ts";

test("safeTitle：冒号变 ` - `，非法字符去掉，空白折叠", () => {
  assert.equal(safeTitle("Reed-Atlas: A catalog of paper gardens"), "Reed-Atlas - A catalog of paper gardens");
  assert.equal(safeTitle('a/b\\c*d?e"f<g>h|i'), "abcdefghi");
  assert.equal(safeTitle("  多余   空白  "), "多余 空白");
  assert.equal(safeTitle("换行\n也算空白"), "换行 也算空白");
});

test("safeTitle：120 字上限，不留首尾点", () => {
  assert.equal(safeTitle("x".repeat(200)).length, 120);
  assert.equal(safeTitle("..隐藏文件.."), "隐藏文件");
  assert.equal(safeTitle("短标题", 3), "短标题");
});

test("frontmatterEnd", () => {
  assert.equal(frontmatterEnd("没有 frontmatter"), 0);
  const md = "---\ntitle: x\n---\n正文";
  assert.equal(md.slice(frontmatterEnd(md)), "正文");
});

test("replaceFigurePlaceholders：换成嵌入引用，找不到的原样保留", () => {
  const md = "第一段\n\n[[FIGURE:1]]\n\n第二段\n\n[[FIGURE:9]]";
  const out = replaceFigurePlaceholders(md, (n) => (n === 1 ? "论文 中文翻译-img-1.png" : null));
  assert.ok(out.includes("![[论文 中文翻译-img-1.png]]"));
  assert.ok(out.includes("[[FIGURE:9]]"));
  assert.deepEqual(remainingPlaceholders(out), [9]);
  assert.deepEqual(remainingPlaceholders("干净的译文"), []);
});

test("linkTargetFromPath", () => {
  assert.equal(linkTargetFromPath("Papers/Notes/Reed-Atlas.md"), "Reed-Atlas");
  assert.equal(linkTargetFromPath("a/b/c.pdf"), "c.pdf");
});
