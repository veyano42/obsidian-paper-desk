/* 落盘日志的纯函数部分：一行日志长什么样、什么时候该轮转、
   一次 codex 调用怎么记（**不记 prompt 全文，只记长度**）。

   零依赖、零副作用，真正写文件的在 src/services/log.ts。
   之所以拆开：日志格式是「读日志的人」的契约，必须有单测钉住。 */

export type LogLevel = "info" | "warn" | "error";

export interface LogRecord {
  /** 时间戳；给字符串就原样用（测试固定时间用） */
  time: Date | string;
  level: LogLevel;
  /** 来源，如 "jobs" / "codex-exec" / "pdf" */
  scope: string;
  message: string;
  /** 附加字段，会序列化成一段 JSON 跟在后面 */
  fields?: Record<string, unknown>;
}

/** 单个日志文件的大小上限；超了就轮转一次。 */
export const LOG_MAX_BYTES = 2 * 1024 * 1024;

/** Notice 文案末尾统一加的这句，让用户知道去哪看细节。 */
export const LOG_HINT = "详情见日志";

/** 给错误文案补上「详情见日志」，已经有了就不重复加。 */
export function withLogHint(message: string): string {
  const text = (message ?? "").trim();
  if (text === "") return LOG_HINT + "。";
  if (text.includes(LOG_HINT)) return text;
  return /[。.!！?？]$/.test(text) ? `${text}${LOG_HINT}。` : `${text}。${LOG_HINT}。`;
}

function isoTime(time: Date | string): string {
  if (typeof time === "string") return time;
  return time.toISOString();
}

/** 把任意值压成能塞进一行的字符串（换行、制表符都转义掉）。 */
function oneLine(value: string): string {
  return value.replace(/\r/g, "").replace(/\n/g, "\\n").replace(/\t/g, "\\t");
}

/**
 * 一条日志一行：`时间  级别  来源  正文  {字段 JSON}`。
 * 字段为空时不输出尾巴；JSON 里的换行由 JSON.stringify 自己转义，
 * 正文里的换行在这里手动转义——一条记录跨行会让 grep 与轮转都变难。
 */
export function formatLogLine(record: LogRecord): string {
  const head = `${isoTime(record.time)}  ${record.level.toUpperCase().padEnd(5)}  ${record.scope}`;
  const body = oneLine(record.message ?? "");
  const fields = record.fields;
  if (!fields || Object.keys(fields).length === 0) return `${head}  ${body}`;
  let tail: string;
  try {
    tail = JSON.stringify(fields, jsonSafe);
  } catch {
    tail = '{"_":"字段无法序列化"}';
  }
  return `${head}  ${body}  ${oneLine(tail)}`;
}

/** JSON.stringify 的 replacer：把 Error、undefined、循环引用都变成能读的东西。 */
function jsonSafe(_key: string, value: unknown): unknown {
  if (value instanceof Error) return formatError(value);
  if (typeof value === "bigint") return String(value);
  if (typeof value === "function") return "[function]";
  return value;
}

/** 当前文件大小是否已经到轮转线。 */
export function shouldRotate(size: number, max: number = LOG_MAX_BYTES): boolean {
  return Number.isFinite(size) && size >= max;
}

/** 错误的可读形式：`名字: 消息` + 栈尾（栈可能几十行，只留末尾）。 */
export function formatError(err: unknown, maxStack = 2000): string {
  if (err instanceof Error) {
    const head = `${err.name}: ${err.message}`;
    const stack = (err.stack ?? "").trim();
    if (stack === "") return head;
    const clipped = stack.length <= maxStack ? stack : "…" + stack.slice(-maxStack);
    return clipped.startsWith(head) ? clipped : `${head}\n${clipped}`;
  }
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

/** stderr 尾巴：日志里比 Notice 能多放一点，但也不能无限长。 */
export function tailText(text: string, max = 4000): string {
  const s = (text ?? "").trim();
  if (s === "") return "";
  return s.length <= max ? s : "…" + s.slice(-max);
}

// ── codex 调用的记录 ──────────────────────────────────────────────────

export interface ExecCallDescription {
  /** 二进制绝对路径 */
  bin: string;
  /** 完整参数数组（prompt 走 stdin，不在里面） */
  args: string[];
  /** prompt 长度（字符数）。**只记长度，绝不记内容**：论文正文属于用户资料。 */
  promptChars: number;
  /** 附图张数 */
  images?: number;
  /** 是否带 --output-schema */
  schema?: boolean;
}

/**
 * 一次 codex 调用记进日志的字段。
 * prompt 全文永不落盘——日志是给排查用的，不该顺手把论文正文抄一份到 ~/.cache。
 */
export function describeExecCall(o: ExecCallDescription): Record<string, unknown> {
  return {
    bin: o.bin,
    args: o.args.join(" "),
    promptChars: o.promptChars,
    images: o.images ?? 0,
    schema: o.schema === true,
  };
}

export interface PdfExtractStats {
  /** 请求抽取的页（不传表示全文） */
  requestedPages?: number[] | null;
  pageCount: number;
  extractedPages: number;
  lines: number;
  pieces: number;
  chars: number;
  durationMs: number;
}

/** PDF 抽取统计记进日志的字段。 */
export function describePdfExtract(s: PdfExtractStats): Record<string, unknown> {
  return {
    pages: s.requestedPages && s.requestedPages.length > 0 ? s.requestedPages.join(",") : "全部",
    pageCount: s.pageCount,
    extracted: s.extractedPages,
    lines: s.lines,
    pieces: s.pieces,
    chars: s.chars,
    ms: s.durationMs,
  };
}
