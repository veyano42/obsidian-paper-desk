/* 自检项的纯数据模型：一项检查长什么样、汇总怎么写、日志怎么记。
   真正去跑的在 src/features/selfcheck.ts（要碰 Obsidian、子进程与文件系统）。 */

export type CheckStatus = "pending" | "ok" | "fail" | "skip";

export interface CheckResult {
  /** 项目名，如「PDF.js」 */
  name: string;
  status: CheckStatus;
  /** 一行说明：成功写关键值，失败写原因 */
  detail: string;
}

/** 每种状态前面的符号；`pending` 用省略号表示还在跑。 */
export function statusMark(status: CheckStatus): string {
  switch (status) {
    case "ok":
      return "✓";
    case "fail":
      return "✗";
    case "skip":
      return "—";
    default:
      return "…";
  }
}

/** Modal 与日志共用的一行文本。 */
export function formatCheckLine(result: CheckResult): string {
  const head = `${statusMark(result.status)} ${result.name}`;
  return result.detail === "" ? head : `${head}：${result.detail}`;
}

export interface CheckSummary {
  ok: number;
  fail: number;
  skip: number;
  pending: number;
  /** 全部跑完且没有失败 */
  passed: boolean;
  /** 一句中文结论 */
  text: string;
}

/** 汇总一句话：给 Modal 底部与日志用。 */
export function summarizeChecks(results: CheckResult[]): CheckSummary {
  const count = (s: CheckStatus): number => results.filter((r) => r.status === s).length;
  const ok = count("ok");
  const fail = count("fail");
  const skip = count("skip");
  const pending = count("pending");
  const passed = fail === 0 && pending === 0;
  const parts = [`通过 ${ok}`];
  if (fail > 0) parts.push(`失败 ${fail}`);
  if (skip > 0) parts.push(`跳过 ${skip}`);
  if (pending > 0) parts.push(`未完成 ${pending}`);
  const head = pending > 0 ? "自检进行中" : passed ? "✅ 自检全部通过" : "自检发现问题";
  return { ok, fail, skip, pending, passed, text: `${head}：${parts.join("，")}` };
}

/** 抽出首页文本的前 N 个字符，压成一行给人眼看。 */
export function previewText(text: string, max = 100): string {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  if (flat === "") return "";
  return flat.length <= max ? flat : flat.slice(0, max) + "…";
}

/** 毫秒转成人读的耗时。 */
export function humanMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}
