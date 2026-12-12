/* src/core/log-format.ts 的单测：日志格式是「读日志的人」的契约，钉死它。 */

import assert from "node:assert/strict";
import test from "node:test";

import {
  LOG_HINT,
  LOG_MAX_BYTES,
  describeExecCall,
  describePdfExtract,
  formatError,
  formatLogLine,
  shouldRotate,
  tailText,
  withLogHint,
} from "../src/core/log-format.ts";

const T = "2026-09-04T12:00:00.000Z";

test("formatLogLine：无字段时只有时间 / 级别 / 来源 / 正文", () => {
  const line = formatLogLine({ time: T, level: "info", scope: "jobs", message: "任务开始" });
  assert.equal(line, `${T}  INFO   jobs  任务开始`);
  assert.equal(line.includes("\n"), false);
});

test("formatLogLine：字段序列化成一段 JSON 跟在后面", () => {
  const line = formatLogLine({
    time: T,
    level: "error",
    scope: "codex-exec",
    message: "非零退出",
    fields: { code: 1, bin: "/x/codex" },
  });
  assert.equal(line, `${T}  ERROR  codex-exec  非零退出  {"code":1,"bin":"/x/codex"}`);
});

test("formatLogLine：正文与字段里的换行都被转义，一条记录永远一行", () => {
  const line = formatLogLine({
    time: T,
    level: "warn",
    scope: "pdf",
    message: "第一行\n第二行",
    fields: { stderr: "a\nb" },
  });
  assert.equal(line.includes("\n"), false);
  assert.match(line, /第一行\\n第二行/);
  assert.match(line, /"stderr":"a\\n b?"|"stderr":"a\\nb"/);
});

test("formatLogLine：Error 字段被展开成可读文本而不是 {}", () => {
  const line = formatLogLine({
    time: T,
    level: "error",
    scope: "jobs",
    message: "失败",
    fields: { error: new Error("炸了") },
  });
  assert.match(line, /Error: 炸了/);
  assert.equal(line.includes('"error":{}'), false);
});

test("formatLogLine：循环引用不会把日志本身弄崩", () => {
  const cyclic: Record<string, unknown> = { name: "a" };
  cyclic.self = cyclic;
  const line = formatLogLine({ time: T, level: "info", scope: "x", message: "y", fields: cyclic });
  assert.match(line, /字段无法序列化/);
});

test("shouldRotate：到 2MB 才轮转", () => {
  assert.equal(LOG_MAX_BYTES, 2 * 1024 * 1024);
  assert.equal(shouldRotate(0), false);
  assert.equal(shouldRotate(LOG_MAX_BYTES - 1), false);
  assert.equal(shouldRotate(LOG_MAX_BYTES), true);
  assert.equal(shouldRotate(LOG_MAX_BYTES + 1), true);
  assert.equal(shouldRotate(Number.NaN), false);
  assert.equal(shouldRotate(100, 50), true);
});

test("formatError：带上名字、消息与栈尾", () => {
  const err = new Error("坏了");
  const text = formatError(err);
  assert.match(text, /^Error: 坏了/);
  assert.match(text, /log-format\.test\.ts/);
});

test("formatError：非 Error 也能读", () => {
  assert.equal(formatError("就是一句话"), "就是一句话");
  assert.equal(formatError({ a: 1 }), '{"a":1}');
});

test("formatError：超长的栈只留末尾，但「名字: 消息」那一行不能丢", () => {
  const err = new Error("x");
  err.stack = "Error: x\n" + "at somewhere\n".repeat(2000);
  const text = formatError(err, 200);
  assert.ok(text.length < 400, `实际 ${text.length}`);
  // 头一行是原始的 `Error: x`，栈被截断，所以中间会出现省略号
  assert.match(text, /^Error: x\n…/);
});

test("tailText：短的原样，长的只留末尾", () => {
  assert.equal(tailText("  短  "), "短");
  assert.equal(tailText(""), "");
  const long = "x".repeat(5000);
  const t = tailText(long, 100);
  assert.equal(t.length, 101);
  assert.equal(t[0], "…");
});

test("describeExecCall：只记 prompt 长度，绝不记内容", () => {
  const fields = describeExecCall({
    bin: "/home/example/.local/bin/codex",
    args: ["exec", "--json", "-m", "gpt-5.6-sol", "-"],
    promptChars: 12345,
    images: 2,
    schema: true,
  });
  assert.equal(fields.promptChars, 12345);
  assert.equal(fields.args, "exec --json -m gpt-5.6-sol -");
  assert.equal(fields.images, 2);
  assert.equal(fields.schema, true);
  assert.equal(Object.keys(fields).includes("prompt"), false);
  assert.equal(JSON.stringify(fields).includes("论文"), false);
});

test("describeExecCall：默认没有图、没有 schema", () => {
  const fields = describeExecCall({ bin: "/x", args: [], promptChars: 0 });
  assert.equal(fields.images, 0);
  assert.equal(fields.schema, false);
});

test("describePdfExtract：不传页码时记「全部」", () => {
  const all = describePdfExtract({
    requestedPages: null,
    pageCount: 12,
    extractedPages: 12,
    lines: 900,
    pieces: 5000,
    chars: 40000,
    durationMs: 130,
  });
  assert.equal(all.pages, "全部");
  assert.equal(all.pageCount, 12);
  assert.equal(all.ms, 130);

  const head = describePdfExtract({
    requestedPages: [1, 2],
    pageCount: 12,
    extractedPages: 2,
    lines: 150,
    pieces: 800,
    chars: 6000,
    durationMs: 20,
  });
  assert.equal(head.pages, "1,2");
  assert.equal(head.extracted, 2);
});

test("withLogHint：补一句「详情见日志」，已经有了就不重复", () => {
  assert.equal(withLogHint("失败：抽不出文字"), `失败：抽不出文字。${LOG_HINT}。`);
  assert.equal(withLogHint("失败了。"), `失败了。${LOG_HINT}。`);
  assert.equal(withLogHint(`已经写了${LOG_HINT}`), `已经写了${LOG_HINT}`);
  assert.equal(withLogHint(""), `${LOG_HINT}。`);
});
