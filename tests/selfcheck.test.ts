/* src/core/selfcheck.ts 与 services/desktop.ts 里几个纯函数的单测。
   自检的展示逻辑要能被单测钉住，否则「✓/✗ 到底怎么算」只能靠肉眼看 Modal。 */

import assert from "node:assert/strict";
import test from "node:test";

import {
  formatCheckLine,
  humanMs,
  previewText,
  statusMark,
  summarizeChecks,
} from "../src/core/selfcheck.ts";
import type { CheckResult } from "../src/core/selfcheck.ts";
import { normalizeOpenDialogResult } from "../src/services/desktop.ts";

const r = (name: string, status: CheckResult["status"], detail = ""): CheckResult => ({ name, status, detail });

test("statusMark：四种状态四个符号", () => {
  assert.equal(statusMark("ok"), "✓");
  assert.equal(statusMark("fail"), "✗");
  assert.equal(statusMark("skip"), "—");
  assert.equal(statusMark("pending"), "…");
});

test("formatCheckLine：有说明时用中文冒号接上，没有就只有标题", () => {
  assert.equal(formatCheckLine(r("codex 二进制", "ok", "/home/example/.local/bin/codex")), "✓ codex 二进制：/home/example/.local/bin/codex");
  assert.equal(formatCheckLine(r("模板", "fail")), "✗ 模板");
});

test("summarizeChecks：全过", () => {
  const s = summarizeChecks([r("a", "ok"), r("b", "ok")]);
  assert.equal(s.passed, true);
  assert.equal(s.ok, 2);
  assert.equal(s.text, "✅ 自检全部通过：通过 2");
});

test("summarizeChecks：有失败就不算通过", () => {
  const s = summarizeChecks([r("a", "ok"), r("b", "fail"), r("c", "skip")]);
  assert.equal(s.passed, false);
  assert.equal(s.fail, 1);
  assert.equal(s.skip, 1);
  assert.equal(s.text, "自检发现问题：通过 1，失败 1，跳过 1");
});

test("summarizeChecks：还有没跑完的就不下结论", () => {
  const s = summarizeChecks([r("a", "ok"), r("b", "pending")]);
  assert.equal(s.passed, false);
  assert.equal(s.pending, 1);
  assert.match(s.text, /^自检进行中/);
});

test("summarizeChecks：空清单不崩", () => {
  const s = summarizeChecks([]);
  assert.equal(s.passed, true);
  assert.equal(s.text, "✅ 自检全部通过：通过 0");
});

test("previewText：压成一行并截断", () => {
  assert.equal(previewText("  多  个\n空白\t字符 "), "多 个 空白 字符");
  assert.equal(previewText(""), "");
  assert.equal(previewText("abcdef", 3), "abc…");
  assert.equal(previewText("abc", 3), "abc");
});

test("humanMs：一秒以内用毫秒，以上用秒", () => {
  assert.equal(humanMs(0), "0 ms");
  assert.equal(humanMs(999), "999 ms");
  assert.equal(humanMs(1500), "1.5 s");
  assert.equal(humanMs(-1), "—");
  assert.equal(humanMs(Number.NaN), "—");
});

test("normalizeOpenDialogResult：新接口的 { canceled, filePaths }", () => {
  assert.deepEqual(normalizeOpenDialogResult({ canceled: false, filePaths: ["/a.pdf", "/b.pdf"] }), {
    canceled: false,
    filePaths: ["/a.pdf", "/b.pdf"],
  });
  assert.deepEqual(normalizeOpenDialogResult({ canceled: true, filePaths: [] }), {
    canceled: true,
    filePaths: [],
  });
});

test("normalizeOpenDialogResult：老接口直接返回路径数组", () => {
  assert.deepEqual(normalizeOpenDialogResult(["/a.pdf"]), { canceled: false, filePaths: ["/a.pdf"] });
  assert.deepEqual(normalizeOpenDialogResult([]), { canceled: true, filePaths: [] });
});

test("normalizeOpenDialogResult：undefined / 垃圾值一律当作取消", () => {
  assert.deepEqual(normalizeOpenDialogResult(undefined), { canceled: true, filePaths: [] });
  assert.deepEqual(normalizeOpenDialogResult(null), { canceled: true, filePaths: [] });
  assert.deepEqual(normalizeOpenDialogResult({ filePaths: "不是数组" }), { canceled: true, filePaths: [] });
});
