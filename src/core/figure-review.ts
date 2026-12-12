/* Manual PDF crops are reusable only for the exact PDF that was reviewed. */
import type { SourceDoc, SourceFigure } from "./chunking.ts";
export const FIGURE_OVERRIDES_FILE = "图表校正.json";
export async function pdfFingerprint(bytes: ArrayBuffer): Promise<string> {
  const hash = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
export function parseFigureOverrides(text: string, sha256: string, doc: SourceDoc): SourceFigure[] {
  const data = JSON.parse(text) as {version?: number; pdfSha256?: string; reviewedAt?: string; figures?: SourceFigure[]};
  if (data.version !== 1 || data.pdfSha256 !== sha256 || typeof data.reviewedAt !== "string" || !Number.isFinite(Date.parse(data.reviewedAt)) || !Array.isArray(data.figures)) {
    throw new Error("图表校正记录无效或 PDF 已变化，请重新逐图核对后更新校正记录。");
  }
  const identities = new Set<string>();
  return data.figures.map((f) => {
    const page = doc.pages.find((p) => p.index === f.page);
    const b = f.bbox;
    const key = `${f.kind}:${f.label}`;
    if (!Number.isInteger(f.page) || !page || !b || ![b.x0,b.y0,b.x1,b.y1].every(Number.isFinite) ||
      b.x0 < 0 || b.y0 < 0 || b.x1 > page.width || b.y1 > page.height || b.x1 <= b.x0 || b.y1 <= b.y0 ||
      !["figure", "table"].includes(f.kind) || typeof f.label !== "string" || !f.label.trim() || typeof f.caption !== "string" || !f.caption.trim() || identities.has(key)) {
      throw new Error(`图表校正区域无效或编号重复：${key}`);
    }
    identities.add(key);
    return {...f, review: "verified"};
  });
}
