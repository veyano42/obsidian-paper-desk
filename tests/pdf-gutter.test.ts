/* detectGutter + mergeItemsToLines 的分栏切分（对 src/core/pdf-layout.ts 的最小修复）。

   背景：两栏期刊左右栏的基线严格对齐，只按 y 分组会把两栏文字并成一行，
   于是正文里会冒出 "5. Conclusion Declaration of competing interest" 这种句子
   （样例 B 12 页里 10 页如此）。修复是在合并成行之前先找出栏间空白带。 */

import test from "node:test";
import assert from "node:assert/strict";
import { detectGutter, mergeItemsToLines } from "../src/core/pdf-layout.ts";
import type { TextPiece } from "../src/core/pdf-layout.ts";

const PAGE_WIDTH = 600;

function piece(str: string, x: number, y: number, width = 200): TextPiece {
  return { str, x, y, width, fontSize: 9, fontName: "F1" };
}

/** 双栏页：左栏 x 60–260，右栏 x 340–540，栏间 260–340 空白 */
function twoColumnPieces(): TextPiece[] {
  const out: TextPiece[] = [];
  for (let i = 0; i < 30; i++) {
    const y = 700 - i * 12;
    out.push(piece(`left line ${i}`, 60, y));
    out.push(piece(`right line ${i}`, 340, y));
  }
  return out;
}

/** 单栏页：整页宽的行 */
function oneColumnPieces(): TextPiece[] {
  const out: TextPiece[] = [];
  for (let i = 0; i < 40; i++) out.push(piece(`full width line ${i}`, 60, 700 - i * 12, 480));
  return out;
}

test("detectGutter：认得双栏页的栏间空白带", () => {
  const gutter = detectGutter(twoColumnPieces(), PAGE_WIDTH);
  assert.ok(gutter, "应当找到空白带");
  assert.ok(gutter.x0 >= 258 && gutter.x0 <= 264, `x0=${gutter.x0}`);
  assert.ok(gutter.x1 >= 336 && gutter.x1 <= 342, `x1=${gutter.x1}`);
});

test("detectGutter：单栏页返回 null", () => {
  assert.equal(detectGutter(oneColumnPieces(), PAGE_WIDTH), null);
});

test("detectGutter：字形太少不下判断", () => {
  assert.equal(detectGutter(twoColumnPieces().slice(0, 10), PAGE_WIDTH), null);
});

test("detectGutter：一侧几乎没有字时不算双栏", () => {
  const pieces = oneColumnPieces().map((p) => ({ ...p, width: 190 }));
  // 左侧 40 条、右侧只有 2 条 → 不该判成双栏
  pieces.push(piece("x", 340, 400, 40), piece("y", 340, 388, 40));
  assert.equal(detectGutter(pieces, PAGE_WIDTH), null);
});

test("mergeItemsToLines：给了空白带就把同一基线的两栏拆成两行", () => {
  const pieces = twoColumnPieces();
  const gutter = detectGutter(pieces, PAGE_WIDTH);
  const without = mergeItemsToLines(pieces);
  const withGutter = mergeItemsToLines(pieces, undefined, gutter);
  assert.equal(without.length, 30);
  assert.equal(without[0].text, "left line 0 right line 0", "不给空白带时会串栏（修复前的行为）");
  assert.equal(withGutter.length, 60);
  assert.deepEqual(
    withGutter.slice(0, 2).map((l) => l.text).sort(),
    ["left line 0", "right line 0"]
  );
});

test("mergeItemsToLines：真正通栏的行不拆", () => {
  const pieces = twoColumnPieces();
  const gutter = detectGutter(pieces, PAGE_WIDTH);
  // 一条横跨空白带的标题行
  pieces.push(piece("A full width heading across the gutter", 60, 720, 480));
  const lines = mergeItemsToLines(pieces, undefined, gutter);
  const heading = lines.find((l) => l.text.startsWith("A full width heading"));
  assert.ok(heading, "通栏标题应当保持一整行");
  assert.equal(heading.text, "A full width heading across the gutter");
});

test("mergeItemsToLines：不传空白带时行为与修复前完全一致", () => {
  const pieces = twoColumnPieces();
  assert.deepEqual(mergeItemsToLines(pieces), mergeItemsToLines(pieces, undefined, null));
});
