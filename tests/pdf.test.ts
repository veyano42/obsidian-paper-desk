/* Optional integration tests use local PDF files from fixtures/. */


import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { detectFigures, extractGraphics, extractPdf, renderRegion, toPlainText } from "../src/services/pdf.ts";
import { nodePdfBackend } from "./pdf-backend-node.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixturesDir = join(root, "fixtures");
const pdfs = existsSync(fixturesDir)
  ? readdirSync(fixturesDir)
      .filter((n) => n.toLowerCase().endsWith(".pdf"))
      .sort()
  : [];
const skip = pdfs.length === 0 ? "fixtures/ 里没有 PDF（见 README 的开发一节）" : false;

function bytesOf(name: string): ArrayBuffer {
  const b = readFileSync(join(fixturesDir, name));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

test("extractPdf + toPlainText：页码标记、正文长度、页尺寸", { skip }, async (t) => {
  const backend = await nodePdfBackend();
  for (const name of pdfs) {
    await t.test(name.slice(0, 40), async () => {
      const doc = await extractPdf(bytesOf(name), { backend });
      assert.ok(doc.pageCount > 1);
      assert.equal(doc.pages.length, doc.pageCount);
      assert.ok(doc.pages[0].width > 100 && doc.pages[0].height > 100);
      assert.ok(doc.pages[0].lines.length > 5, "首页应该抽得出文字行");

      const text = toPlainText(doc);
      assert.ok(text.startsWith("=== Page 1 ==="));
      assert.ok(text.length > 5000, `正文太短：${text.length}`);
      assert.ok(text.includes(`=== Page ${doc.pageCount} ===`));
      // 断字连字符不该留在正文里（行末 `-` 后面直接跟换行）
      assert.equal(/[a-z]-\n[a-z]/.test(text), false);
    });
  }
});

test("toPlainText：pages 与 maxChars 生效", { skip }, async () => {
  const backend = await nodePdfBackend();
  const doc = await extractPdf(bytesOf(pdfs[0]), { backend, pages: [1, 2] });
  assert.equal(doc.pages.length, 2);
  const two = toPlainText(doc, { pages: [1] });
  assert.ok(two.startsWith("=== Page 1 ==="));
  assert.ok(!two.includes("=== Page 2 ==="));
  assert.equal(toPlainText(doc, { maxChars: 500 }).length, 500);
  assert.ok(!toPlainText(doc, { pageMarkers: false }).includes("=== Page"));
});

test("detectFigures：检出图表、bbox 在页内、不含大段正文", { skip }, async (t) => {
  const backend = await nodePdfBackend();
  for (const name of pdfs) {
    await t.test(name.slice(0, 40), async () => {
      const bytes = bytesOf(name);
      const doc = await extractPdf(bytes, { backend });
      const figures = detectFigures(doc, await extractGraphics(bytes, { backend }));
      assert.ok(figures.length >= 5, `至少应检出 5 个图表区域，实际 ${figures.length}`);

      const pageByIndex = new Map(doc.pages.map((p) => [p.index, p]));
      for (const f of figures) {
        const page = pageByIndex.get(f.page);
        assert.ok(page, `页码 ${f.page} 越界`);
        assert.ok(f.bbox.x0 >= 0 && f.bbox.y0 >= 0, "bbox 不能有负坐标");
        assert.ok(f.bbox.x1 <= page!.width + 1 && f.bbox.y1 <= page!.height + 1, "bbox 不能超出页面");
        assert.ok(f.bbox.x1 > f.bbox.x0 && f.bbox.y1 > f.bbox.y0);
        const area = (f.bbox.x1 - f.bbox.x0) * (f.bbox.y1 - f.bbox.y0);
        // 有图注背书的区域放宽到 0.92：整版插图（样例 A 附录 Figure 9 那种九宫格热力图）
        // 是合法的；没有图注还占满整页的才是版式底图。
        const maxRatio = f.caption ? 0.92 : 0.8;
        assert.ok(area <= page!.width * page!.height * maxRatio, "整页大小的区域是版式底图，不该当插图");
      }

      // 绝大多数区域应该配得上图注；配不上的说明检测在乱抓
      const withCaption = figures.filter((f) => f.caption).length;
      assert.ok(withCaption / figures.length >= 0.7, `有图注的比例太低：${withCaption}/${figures.length}`);
    });
  }
});

test("renderRegion：PNG 头正确、尺寸符合 scale", { skip }, async () => {
  const backend = await nodePdfBackend();
  const bytes = bytesOf(pdfs[0]);
  const doc = await extractPdf(bytes, { backend });
  const figures = detectFigures(doc, await extractGraphics(bytes, { backend }));
  assert.ok(figures.length > 0);
  const f = figures[0];
  const png = await renderRegion(bytes, f.page, f.bbox, 2, backend);
  const head = new Uint8Array(png.slice(0, 8));
  assert.deepEqual([...head], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "PNG 魔数");
  const view = new DataView(png);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  const expectedW = Math.ceil((f.bbox.x1 - f.bbox.x0) * 2);
  const expectedH = Math.ceil((f.bbox.y1 - f.bbox.y0) * 2);
  // 横排页面会把宽高互换，两种都认
  const ok = (Math.abs(width - expectedW) <= 2 && Math.abs(height - expectedH) <= 2) ||
    (Math.abs(width - expectedH) <= 2 && Math.abs(height - expectedW) <= 2);
  assert.ok(ok, `渲染尺寸 ${width}×${height}，期待 ${expectedW}×${expectedH}`);
  assert.ok(png.byteLength > 1000, "PNG 不该是空白的几个字节");
});
