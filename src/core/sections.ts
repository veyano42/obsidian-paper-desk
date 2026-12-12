/* 论文笔记里五个插件小节的「按序 upsert」。

   笔记里插件自己写的小节从上到下固定为：
       ## 摘要 → ## 讲解 → ## 章节概括 → ## 中文译文 → ## 问答
   五个写入方（导入写摘要、AI 讲解、逐章概括、翻译、问答面板）都只走 `upsertOrderedSection`：
   目标小节在就原地改（整段替换或末尾追加），不在就插到它在这个序列里该在的位置——
   前一个存在的小节之后、后一个存在的小节之前，都不存在才追加到文末。
   用户自己加的其他小节（`## 参考`、`## 笔记` 之类）位置一律不动。

   零 Obsidian 依赖，可被 node --test 直接跑（tests/sections.test.ts）。
   小节边界只按 `## ` 二级标题判定，且**代码围栏里的 `## ` 不算标题**——
   摘要与问答里都可能出现带 `#` 注释的代码块。 */

import { demoteHeadings } from "./chunking.ts";

/** 五个插件小节的固定顺序。 */
export const SECTION_ORDER = ["摘要", "讲解", "章节概括", "中文译文", "问答"] as const;

export type OrderedSectionName = (typeof SECTION_ORDER)[number];

/** 问答小节的名字，写入方用它，免得到处写字符串。 */
export const QA_SECTION = "问答";

export type UpsertMode = "replace" | "append";

export interface SectionRange {
  /** `## 标题` 那一行的起点 */
  start: number;
  /** 小节结束位置（下一个同级或更高级标题之前） */
  end: number;
}

interface HeadingHit {
  /** 标题行的起点 */
  index: number;
  /** 标题行末尾（不含换行） */
  lineEnd: number;
  level: number;
  text: string;
}

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING_LINE_RE = /^ {0,3}(#{1,6})[ \t]+(\S.*?)[ \t]*$/;

/**
 * 扫出所有 ATX 标题，跳过围栏代码块里的行。
 * 围栏按 CommonMark 的宽松规则认：``` 或 ~~~ 起，同种字符且不短于开栏的那行结束。
 */
export function scanHeadings(markdown: string): HeadingHit[] {
  const out: HeadingHit[] = [];
  let fence: string | null = null;
  let offset = 0;
  for (const line of markdown.split("\n")) {
    const start = offset;
    offset += line.length + 1;
    const f = FENCE_RE.exec(line);
    if (fence !== null) {
      // 只有同种、不更短的围栏才关闭；关闭行后面不能跟别的内容
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && line.slice(f[0].length).trim() === "") {
        fence = null;
      }
      continue;
    }
    if (f) {
      fence = f[1];
      continue;
    }
    const m = HEADING_LINE_RE.exec(line);
    if (!m) continue;
    out.push({ index: start, lineEnd: start + line.length, level: m[1].length, text: m[2] });
  }
  return out;
}

/**
 * 找 `## <heading>` 小节的范围（起点是标题行，终点是下一个同级或更高级标题之前）。
 * 找不到返回 null。围栏代码块里的 `## ` 不会被误当成标题或终点。
 */
export function findSection(markdown: string, heading: string, level = 2): SectionRange | null {
  const heads = scanHeadings(markdown);
  const want = heading.trim();
  const i = heads.findIndex((h) => h.level === level && h.text.trim() === want);
  if (i < 0) return null;
  const next = heads.slice(i + 1).find((h) => h.level <= level);
  return { start: heads[i].index, end: next ? next.index : markdown.length };
}

/** 拼一个小节块，末尾正好一个换行。 */
function block(heading: string, body: string, level: number): string {
  const text = body.trim();
  const hashes = "#".repeat(level);
  return text === "" ? `${hashes} ${heading}\n` : `${hashes} ${heading}\n\n${text}\n`;
}

/** 在 `pos` 处插入一个完整小节，前后各留一个空行；正文与 frontmatter 不动。 */
function insertAt(markdown: string, pos: number, text: string): string {
  const before = markdown.slice(0, pos);
  const after = markdown.slice(pos).replace(/^\n+/, "");
  const head = before.trim() === "" ? before.replace(/\n*$/, "") : before.replace(/\n*$/, "\n\n");
  return head + text + (after === "" ? "" : "\n" + after);
}

/** 替换 `[start, end)` 这段为新小节，后面的内容与它之间保证有一个空行。 */
function spliceSection(markdown: string, range: SectionRange, text: string): string {
  const after = markdown.slice(range.end);
  return markdown.slice(0, range.start) + text + (after === "" ? "" : "\n" + after.replace(/^\n+/, ""));
}

export interface OrderedUpsertOptions {
  /** 标题级别，默认 2 */
  level?: number;
  /** 顺序表，默认 SECTION_ORDER；测试与将来扩展用 */
  order?: readonly string[];
}

/**
 * 按 `SECTION_ORDER` 插入 / 更新一个小节。
 *
 * - `mode: "replace"`：小节已存在则整段换掉标题之后的内容；
 * - `mode: "append"`：小节已存在则把 `body` 追加到它末尾（问答用）；
 * - 小节不存在：从序列里它前面的小节往回找第一个存在的，插在那一节之后；
 *   前面都没有就从它后面的小节往后找第一个存在的，插在那一节之前；
 *   两头都没有就追加到文末。
 *
 * 其他小节与正文一字不动，frontmatter 不受影响。
 */
export function upsertOrderedSection(
  markdown: string,
  name: string,
  body: string,
  mode: UpsertMode = "replace",
  opts: OrderedUpsertOptions = {}
): string {
  const level = opts.level ?? 2;
  const order = opts.order ?? SECTION_ORDER;

  const found = findSection(markdown, name, level);
  if (found) {
    if (mode === "append") {
      const current = markdown.slice(found.start, found.end).replace(/\s+$/, "");
      const added = body.trim();
      const merged = added === "" ? current + "\n" : `${current}\n\n${added}\n`;
      return spliceSection(markdown, found, merged);
    }
    return spliceSection(markdown, found, block(name, body, level));
  }

  const text = block(name, body, level);
  const idx = order.indexOf(name);
  if (idx >= 0) {
    // 前面第一个存在的小节之后
    for (let i = idx - 1; i >= 0; i--) {
      const anchor = findSection(markdown, order[i], level);
      if (anchor) return insertAt(markdown, anchor.end, text);
    }
    // 后面第一个存在的小节之前
    for (let i = idx + 1; i < order.length; i++) {
      const anchor = findSection(markdown, order[i], level);
      if (anchor) return insertAt(markdown, anchor.start, text);
    }
  }

  // 序列里一个都没有：追加到文末（空笔记 / 只有 frontmatter 时不留多余空行）
  return insertAt(markdown, markdown.length, text);
}

// ── 问答落笔──────────────────────────────────────────────

/** 问题首行超过这个长度就截断加省略号，全文另起一行写。 */
const QUESTION_HEAD_MAX = 60;

/** 折行、制表符都压成空格：标题只占一行。 */
function firstLine(text: string): string {
  const line = text.trim().split(/\r?\n/, 1)[0] ?? "";
  return line.replace(/\s+/g, " ").trim();
}

/**
 * 一轮问答在 `## 问答` 里的样子：
 *
 * ```
 * ### 问：<问题首行，超过 60 字截断加 …>
 *
 * <问题全文（首行被截断或问题有多行时才写）>
 *
 * <回答正文，标题整体降到 #### 起>
 * ```
 *
 * 回答里的标题一律降到 `####` 起，保证小节内不出现 `##` / `###`
 * 而把这一轮从 `### 问：…` 的层级里挤出去。
 */
export function formatQaTurn(question: string, answer: string): string {
  const q = question.trim();
  const head = firstLine(q);
  const truncated = head.length > QUESTION_HEAD_MAX;
  const title = truncated ? `${head.slice(0, QUESTION_HEAD_MAX)}…` : head || "（空问题）";

  const parts = [`### 问：${title}`];
  // 首行被截断，或问题本来就是多行：把问题全文再写一遍，免得只剩标题
  if (truncated || q.includes("\n")) parts.push(q);

  const body = demoteHeadings(answer.trim(), 4, false).trim();
  if (body !== "") parts.push(body);
  return parts.join("\n\n");
}
