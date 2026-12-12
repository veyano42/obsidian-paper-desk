import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { detectFigures } from "../src/services/pdf.ts";
import { parseCaptionLabel } from "../src/core/pdf-layout.ts";
import { parseFigureOverrides } from "../src/core/figure-review.ts";
const samples = JSON.parse(fs.readFileSync(new URL("./fixtures/crop-regressions.json", import.meta.url), "utf8"));
const detect = (sample: number, page: number) => {
  const fixture = samples.find((s: any) => s.sample === sample && s.doc.pages[0].index === page);
  return detectFigures(fixture.doc, fixture.graphics);
};
test("正文引用和表格里的 Figure 8 行不是图注", () => {
  for (const s of ["Table 13 compares hierarchical methods.", "Table 10 shows results", "Figure 8 5.20 3.78 0.35 0.012"]) assert.equal(parseCaptionLabel(s), null);
  assert.deepEqual(parseCaptionLabel("Fig. 12 25 example trajectories"), {kind:"figure",label:"12"});
  assert.deepEqual(parseCaptionLabel("Figure 19: Scene diversity sends latent variance"), {kind:"figure",label:"19"});
});
test("跨栏图注较窄时仍保留完整位图", () => {
  const f = detect(0,9).find(f => f.kind === "figure" && f.label === "3")!;
  assert.ok(f.bbox.x0 <= 85 && f.bbox.x1 >= 510);
});
test("侧边图注定位实际高度控制器，表格保留合并表头和末行", () => {
  const f = detect(0,10).find(f => f.kind === "figure" && f.label === "6")!;
  assert.ok(f.bbox.x0 > 170 && f.bbox.x1 > 540 && f.bbox.y0 < 80 && f.bbox.y1 < 145);
  const table = detect(0,16).find(f => f.kind === "table" && f.label === "10")!;
  assert.ok(table.bbox.y0 <= 541 && table.bbox.y1 >= 707);
});
test("Table IV 和 Table V 完整且不包含相邻曲线", () => {
  for (const [page,label,bottom] of [[13,"IV",596],[14,"V",587]] as const) {
    const items=detect(1,page); const t=items.find(f=>f.kind==="table"&&f.label===label)!;
    assert.ok(t.bbox.y0 <= bottom+1 && t.bbox.y0 > 580 && t.bbox.y1 >= 705);
    assert.ok(items.some(f=>f.kind==="figure"));
  }
});
test("并排图表各有正确编号，Conclusion 不再充当图片", () => {
  const a=detect(2,7);
  assert.ok(a.some(f=>f.kind==="table"&&f.label==="1"&&f.bbox.x1<310));
  assert.ok(a.some(f=>f.kind==="figure"&&f.label==="7"&&f.bbox.x0>305));
  assert.equal(detect(2,10).length,0);
  assert.ok(detect(2,36).some(f=>f.kind==="figure"&&f.label==="19"&&f.bbox.x0>315));
});
test("校正记录绑定 PDF，拒绝越界、重复、非有限数和不匹配指纹", () => {
  const doc={pageCount:1,pages:[{index:1,width:600,height:800,twoColumn:false,lines:[]}]};
  const f={page:1,kind:"figure",label:"1",caption:"Figure 1",bbox:{x0:10,y0:10,x1:100,y1:100}};
  const payload={version:1,pdfSha256:"a",reviewedAt:"2026-10-13",figures:[f]};
  assert.equal(parseFigureOverrides(JSON.stringify(payload),"a",doc)[0].review,"verified");
  assert.throws(()=>parseFigureOverrides(JSON.stringify(payload),"b",doc));
  assert.throws(()=>parseFigureOverrides(JSON.stringify({...payload,figures:[f,f]}),"a",doc));
  assert.throws(()=>parseFigureOverrides(JSON.stringify({...payload,figures:[{...f,bbox:{...f.bbox,x1:601}}]}),"a",doc));
  assert.throws(()=>parseFigureOverrides(JSON.stringify({...payload,figures:[{...f,bbox:{...f.bbox,x1:null}}]}),"a",doc));
});
