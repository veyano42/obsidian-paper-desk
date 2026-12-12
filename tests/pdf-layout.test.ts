import test from "node:test";
import assert from "node:assert/strict";
import {
  anchorFiguresByCaption,
  boxArea,
  buildWordSet,
  clampBox,
  clusterBoxes,
  containedRatio,
  dedupeRegions,
  estimateColumnWidth,
  detectColumnSplit,
  expandBox,
  findCaptionFor,
  findCaptionSpans,
  groupTableRules,
  isBodyTextLine,
  isHorizontalRule,
  isPageFurniture,
  isParagraphBreak,
  joinHyphenated,
  linesToParagraphs,
  makeBox,
  median,
  mergeCollinearRules,
  mergeItemsToLines,
  markBodyTextLines,
  mergeOverlapping,
  orderLines,
  overlapRatio,
  parseCaptionLabel,
  textLineBox,
  unionBox,
  weightedMedian,
  xOverlapRatio,
} from "../src/core/pdf-layout.ts";
import type { Box, TextLine, TextPiece } from "../src/core/pdf-layout.ts";

const piece = (str: string, x: number, y: number, width = str.length * 4, fontSize = 10): TextPiece => ({
  str,
  x,
  y,
  width,
  fontSize,
  fontName: "f1",
});

const line = (text: string, x0: number, x1: number, y: number, fontSize = 10, column = 0): TextLine => ({
  text,
  x0,
  x1,
  y,
  fontSize,
  column,
});

test("几何工具", () => {
  const a = makeBox(10, 40, 0, 0); // 故意传反
  assert.deepEqual(a, { x0: 0, y0: 0, x1: 10, y1: 40 });
  assert.equal(boxArea(a), 400);
  assert.deepEqual(unionBox(a, makeBox(20, 0, 30, 10)), { x0: 0, y0: 0, x1: 30, y1: 40 });
  assert.deepEqual(expandBox(a, 1, 2), { x0: -1, y0: -2, x1: 11, y1: 42 });
  assert.deepEqual(clampBox(makeBox(-5, -5, 100, 100), makeBox(0, 0, 50, 50)), { x0: 0, y0: 0, x1: 50, y1: 50 });
  assert.equal(median([]), 0);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
});

test("重叠比例", () => {
  const a = makeBox(0, 0, 10, 10);
  assert.equal(overlapRatio(a, makeBox(20, 20, 30, 30)), 0);
  assert.equal(overlapRatio(a, makeBox(0, 0, 5, 10)), 1, "小框整个在大框里 = 1");
  assert.equal(containedRatio(makeBox(0, 0, 5, 5), a), 1);
  assert.equal(containedRatio(makeBox(-5, 0, 5, 5), a), 0.5);
  assert.equal(xOverlapRatio(a, makeBox(5, 0, 25, 10)), 0.5);
});

test("mergeItemsToLines：同基线合并、按 x 排序、按字号补空格", () => {
  const lines = mergeItemsToLines([
    piece("world", 40, 700, 20),
    piece("Hello", 10, 700, 25),
    piece("下一行", 10, 686),
  ]);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text, "Hello world");
  assert.equal(lines[0].x0, 10);
  assert.equal(lines[0].y, 700);
  assert.equal(lines[1].text, "下一行");
});

test("mergeItemsToLines：基线抖动 0.5pt 仍算同一行；空串丢弃", () => {
  const lines = mergeItemsToLines([piece("a", 10, 700), piece("b", 20, 700.4), piece("", 30, 700)]);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, "a b");
});

test("detectColumnSplit：双栏识别，单栏返回 null", () => {
  const two: TextLine[] = [];
  for (let i = 0; i < 10; i++) {
    two.push(line("左栏文字", 40, 280, 700 - i * 12));
    two.push(line("右栏文字", 310, 550, 700 - i * 12));
  }
  assert.equal(detectColumnSplit(two, 595), 297.5);

  const one: TextLine[] = [];
  for (let i = 0; i < 20; i++) one.push(line("通栏文字", 40, 550, 700 - i * 12));
  assert.equal(detectColumnSplit(one, 595), null);

  assert.equal(detectColumnSplit([line("太少", 40, 100, 700)], 595), null);
});

test("orderLines：先左栏自上而下、再右栏；跨栏行留在左栏", () => {
  const lines: TextLine[] = [];
  for (let i = 0; i < 10; i++) {
    lines.push(line(`L${i}`, 40, 280, 700 - i * 12));
    lines.push(line(`R${i}`, 310, 550, 700 - i * 12));
  }
  lines.push(line("通栏标题", 40, 550, 730));
  const ordered = orderLines(lines, 595);
  assert.equal(ordered[0].text, "通栏标题");
  assert.equal(ordered[0].column, 0);
  const firstRight = ordered.findIndex((l) => l.column === 1);
  assert.ok(ordered.slice(0, firstRight).every((l) => l.column === 0));
  assert.equal(ordered[firstRight].text, "R0");
});

test("joinHyphenated：只在字母-字母间合并", () => {
  assert.equal(joinHyphenated("inter-", "national"), "international");
  assert.equal(joinHyphenated("inter-", "National"), null, "下一行大写多半是新词");
  assert.equal(joinHyphenated("state of the", "art"), null);
  assert.equal(joinHyphenated("2020-", "2021"), null);
});

test("joinHyphenated：给了词表就只在拼出来的词全文出现过时才合并", () => {
  // "international" 在别处出现过 → 断词，合并
  const vocab = buildWordSet(["An international benchmark for real-world tasks."]);
  assert.equal(joinHyphenated("inter-", "national bench", vocab), "international bench");
});

test("joinHyphenated：词本身自带的连字符恰好断在行末时保留", () => {
  // 全文里只有 "real-world"，从没出现过 "realworld" → 保留连字符
  const vocab = buildWordSet(["We evaluate on real-world data.", "The world is large."]);
  assert.equal(joinHyphenated("on real-", "world data", vocab), "on real-world data");
  // 不传词表仍是旧行为（合并），保证纯函数调用方不受影响
  assert.equal(joinHyphenated("on real-", "world data"), "on realworld data");
});

test("buildWordSet：按非字母切词，连字符复合词不会贡献拼合形式", () => {
  const vocab = buildWordSet(["real-world, Cross-Subject"]);
  assert.ok(vocab.has("real") && vocab.has("world"));
  assert.ok(!vocab.has("realworld"), "拼合形式绝不能从带连字符的词里冒出来");
  assert.ok(vocab.has("subject"), "大小写归一");
});

test("isParagraphBreak：换栏、大行距、字号变化都断段", () => {
  const a = line("上一行", 40, 280, 700);
  assert.ok(isParagraphBreak(a, line("下一行", 40, 280, 700, 10, 1), 12, 240), "换栏");
  assert.ok(isParagraphBreak(a, line("下一行", 40, 280, 660), 12, 240), "行距过大");
  assert.ok(isParagraphBreak(a, line("小标题", 40, 280, 688, 14), 12, 240), "字号变了");
  assert.ok(!isParagraphBreak(a, line("下一行", 40, 280, 688), 12, 240), "普通续行");
});

test("linesToParagraphs：连字符还原并按空行分段", () => {
  const lines = [
    line("This is an inter-", 40, 280, 700),
    line("national bench-", 40, 280, 688),
    line("mark.", 40, 120, 676),
    line("新的一段从这里开始。", 40, 280, 620),
  ];
  const paragraphs = linesToParagraphs(lines);
  assert.equal(paragraphs.length, 2);
  assert.equal(paragraphs[0], "This is an international benchmark.");
  assert.equal(paragraphs[1], "新的一段从这里开始。");
  assert.deepEqual(linesToParagraphs([]), []);
});

test("clusterBoxes：靠近的并成一簇，远的分开", () => {
  const clusters = clusterBoxes(
    [makeBox(0, 0, 10, 10), makeBox(12, 0, 20, 10), makeBox(200, 200, 210, 210)],
    5
  ).sort((a, b) => a.box.x0 - b.box.x0);
  assert.equal(clusters.length, 2);
  assert.equal(clusters[0].count, 2);
  assert.deepEqual(clusters[0].box, { x0: 0, y0: 0, x1: 20, y1: 10 });
  assert.equal(clusters[1].count, 1);
});

test("isPageFurniture：只滤页边极扁块，不再误伤近满宽的表格线", () => {
  assert.ok(isPageFurniture(makeBox(40, 780, 550, 784), 595, 794), "页眉线");
  assert.ok(isPageFurniture(makeBox(40, 20, 550, 24), 595, 794), "页脚线");
  // 单栏排版里表格顶线本来就接近版心宽，滤掉它会让截图从表格中间切起
  assert.ok(!isPageFurniture(makeBox(38, 705, 558, 706), 595, 794), "版心里的表格线要留着");
});

test("isHorizontalRule", () => {
  assert.ok(isHorizontalRule(makeBox(38, 705, 558, 706)));
  assert.ok(!isHorizontalRule(makeBox(38, 600, 558, 700)), "高的不是线");
  assert.ok(!isHorizontalRule(makeBox(38, 705, 44, 706)), "太短的不是线");
});

test("mergeCollinearRules：一行 12 段 \\cmidrule 合成整条线", () => {
  const segments = [];
  for (let i = 0; i < 12; i++) segments.push(makeBox(38 + i * 40, 705.4, 76 + i * 40, 705.9));
  segments.push(makeBox(38, 588.2, 558, 588.7));
  const merged = mergeCollinearRules(segments);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].x0, 38);
  assert.equal(merged[0].x1, 516);
  assert.equal(merged[1].y0, 588.2);
});

test("mergeCollinearRules：同一行里隔得远的两段不合并", () => {
  const merged = mergeCollinearRules([makeBox(0, 100, 50, 101), makeBox(400, 100, 450, 101)]);
  assert.equal(merged.length, 2);
});

test("groupTableRules：至少两条线才算表；图注是硬分界", () => {
  const top = makeBox(38, 705, 558, 706);
  const bottom = makeBox(38, 655, 558, 656);
  const nextTop = makeBox(38, 600, 558, 601);
  const nextBottom = makeBox(38, 550, 558, 551);
  const noCaption = groupTableRules([top, bottom, nextTop, nextBottom], []);
  assert.equal(noCaption.length, 1, "没有图注时四条线会被并成一张表");

  const caption = makeBox(38, 620, 100, 630); // 「Table 5」
  const withCaption = groupTableRules([top, bottom, nextTop, nextBottom], [caption]);
  assert.equal(withCaption.length, 2, "图注把上下两张表分开");
  assert.equal(withCaption[0].y0, 655);
  assert.equal(withCaption[1].y1, 601);

  assert.equal(groupTableRules([top], []).length, 0, "孤零零一条线是分隔线，不是表");
});

test("parseCaptionLabel", () => {
  assert.deepEqual(parseCaptionLabel("Figure 1: Visual results"), { kind: "figure", label: "1" });
  assert.deepEqual(parseCaptionLabel("Fig. 3. LLM fine-tuning"), { kind: "figure", label: "3" });
  assert.deepEqual(parseCaptionLabel("Table 4 Ablation study"), { kind: "table", label: "4" });
  assert.deepEqual(parseCaptionLabel("表 2 对比"), { kind: "table", label: "2" });
  assert.equal(parseCaptionLabel("这是一段普通正文"), null);
  assert.equal(parseCaptionLabel("Tabular data are shown"), null);
});

test("findCaptionFor：图注在下、表注在上，方向对的优先", () => {
  const box = makeBox(50, 400, 500, 600);
  const lines = [
    line("Figure 2: 说明文字", 50, 400, 385),
    line("正文一行", 50, 500, 620),
    line("Table 9 别的表", 50, 200, 640),
  ];
  const cap = findCaptionFor(box, lines);
  assert.ok(cap);
  assert.equal(cap.kind, "figure");
  assert.equal(cap.label, "2");

  assert.equal(findCaptionFor(box, [line("Figure 2: 太远", 50, 400, 100)], 72), null);
  assert.equal(findCaptionFor(box, [line("Figure 2: 不重叠", 560, 590, 385)], 72), null);
});

test("mergeOverlapping：高度重叠的候选并成一个", () => {
  const merged = mergeOverlapping([
    { box: makeBox(0, 0, 100, 100) },
    { box: makeBox(10, 10, 110, 110) },
    { box: makeBox(500, 500, 600, 600) },
  ]);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0].box, { x0: 0, y0: 0, x1: 110, y1: 110 });
});

// ── 图注锚定（0.2.0，SPEC §10.2）──────────────────────────────────────

function anchorLine(text: string, y: number, x0 = 100, x1 = 500, fontSize = 10): TextLine {
  return { text, x0, x1, y, fontSize, column: 0 };
}

test("weightedMedian：按字符数加权，避开满页刻度带偏的字号", () => {
  // 40 行 5pt 的坐标刻度（每行 3 字）对 6 行 10pt 的正文（每行 80 字）
  const values = [...Array(40).fill(5), ...Array(6).fill(10)];
  const weights = [...Array(40).fill(3), ...Array(6).fill(80)];
  assert.equal(median(values), 5, "裸中位数被刻度带跑了");
  assert.equal(weightedMedian(values, weights), 10);
  assert.equal(weightedMedian([], []), 0);
});

test("findCaptionSpans：句号收尾就断，表头不会被当成图注续行", () => {
  const lines = [
    anchorLine("Table 1: Information of datasets used for downstream evaluation.", 152),
    anchorLine("Dataset #Channel Sampling Rate Duration #Sample Task", 140),
    anchorLine("LUMA 16 128 Hz 20 seconds 125,000 Binary classification", 124),
  ];
  const spans = findCaptionSpans(lines);
  assert.equal(spans.length, 1);
  assert.equal(spans[0].index, 0);
  assert.equal(spans[0].endIndex, 0, "首行以句号收尾，表头行不算续行");
  assert.equal(spans[0].kind, "table");
  assert.equal(spans[0].label, "1");
});

test("findCaptionSpans：没收尾的图注按行距续接", () => {
  const lines = [
    anchorLine("Figure 2: The architecture design of the tokenizer, which is", 570),
    anchorLine("trained by reconstructing both temporal and frequency domain.", 559),
    anchorLine("2) Large-scale multi-layer paper folding.", 530),
  ];
  const spans = findCaptionSpans(lines);
  assert.equal(spans.length, 1);
  assert.equal(spans[0].endIndex, 1, "第 3 行隔了一个段距，不算续行");
});

test("isBodyTextLine：宽行算正文，图形聚类框里的宽行不算", () => {
  const opts = { bodyFontSize: 10, columnWidth: 400, clusters: [] as Box[] };
  const wide = anchorLine("这是一整行排满版心的正文。", 300, 100, 500);
  const narrow = anchorLine("0.8", 300, 100, 120, 5);
  assert.equal(isBodyTextLine(wide, textLineBox(wide), opts), true);
  assert.equal(isBodyTextLine(narrow, textLineBox(narrow), opts), false, "窄且小的是图内文字");
  const inTable = { ...opts, clusters: [makeBox(90, 280, 510, 320)] };
  assert.equal(isBodyTextLine(wide, textLineBox(wide), inTable), false, "表格线围出来的框里的宽行是表格行");
  const heading = anchorLine("3.7 COMPARISON OF MULTI-LAYER FOLDING", 300, 100, 400, 8);
  assert.equal(isBodyTextLine(heading, textLineBox(heading), opts), true, "小型大写章节标题也是边界");
});

test("markBodyTextLines：段末短行与绕图窄行沿阅读序传递", () => {
  const lines = [
    anchorLine("这一行排满了版心，是不折不扣的正文。", 300, 100, 500),
    anchorLine("scenarios.", 289, 100, 160),
    anchorLine("LUMA", 250, 120, 150, 5),
  ];
  const flags = markBodyTextLines(lines, { bodyFontSize: 10, columnWidth: 400, clusters: [] });
  assert.deepEqual(flags, [true, true, false]);
});

test("anchorFiguresByCaption：图注在下向上扫，停在最近一行正文；多子图并成一张", () => {
  const lines = [
    anchorLine("上面这一段是正文，图不许越过它。", 600, 100, 500),
    anchorLine("(a)", 560, 140, 160, 5),
    anchorLine("(b)", 560, 340, 360, 5),
    anchorLine("Figure 3: Two panels side by side.", 500, 100, 400),
    anchorLine("下面这一段也是正文。", 470, 100, 500),
  ];
  const [region] = anchorFiguresByCaption(lines, {
    pageWidth: 612,
    pageHeight: 792,
    bodyFontSize: 10,
    columnWidth: 400,
    clusters: [],
    graphics: [makeBox(130, 530, 180, 580), makeBox(330, 530, 380, 580)],
  });
  assert.ok(region, "应该锚出一个区域");
  assert.ok(region.box.y1 <= 597.6, "顶边不许越过正文行");
  assert.ok(region.box.y0 >= 508, "底边不许压到图注");
  assert.ok(region.box.x0 <= 130 && region.box.x1 >= 380, `多子图要并成一张，实际 ${JSON.stringify(region.box)}`);
});

test("anchorFiguresByCaption：表注在上向下扫，表头行留在区域里", () => {
  const lines = [
    anchorLine("上面这一段是正文。", 300, 100, 500),
    anchorLine("Table 2: Results.", 260, 100, 300),
    anchorLine("Method Acc F1", 240, 110, 480, 10),
    anchorLine("A 0.9 0.8", 228, 110, 480, 10),
    anchorLine("下面这一段是正文。", 180, 100, 500),
  ];
  const cluster = makeBox(105, 220, 490, 250);
  const [region] = anchorFiguresByCaption(lines, {
    pageWidth: 612,
    pageHeight: 792,
    bodyFontSize: 10,
    columnWidth: 400,
    clusters: [cluster],
    graphics: [makeBox(105, 249, 490, 250), makeBox(105, 220, 490, 221)],
  });
  assert.ok(region);
  assert.ok(region.box.y1 <= 257.6, "顶边不许压到表注");
  assert.ok(region.box.y0 >= 187.4, "底边不许越过下面的正文");
  assert.ok(region.box.y0 <= 221 && region.box.y1 >= 250, "整张表要在里面（含表头行）");
});

test("dedupeRegions：同一个 bbox 只留一份", () => {
  const a = { box: makeBox(0, 0, 100, 100), tag: "a" };
  const b = { box: makeBox(1, 1, 101, 101), tag: "b" };
  const c = { box: makeBox(300, 300, 400, 400), tag: "c" };
  const out = dedupeRegions([a, b, c]);
  assert.equal(out.length, 2);
  assert.deepEqual(
    out.map((o) => o.tag),
    ["a", "c"]
  );
});

test("estimateColumnWidth：取行宽上半段的中位数", () => {
  const lines = [
    anchorLine("x", 1, 100, 120),
    anchorLine("x", 2, 100, 500),
    anchorLine("x", 3, 100, 500),
    anchorLine("x", 4, 100, 500),
  ];
  assert.equal(estimateColumnWidth(lines), 400);
  assert.equal(estimateColumnWidth([]), 0);
});
