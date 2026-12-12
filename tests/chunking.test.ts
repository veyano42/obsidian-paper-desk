/* src/core/chunking.ts 的单测：段落行号、占位符插入位置、参考文献剥离、
   分块、拼接与校验统计、缓存键。全部纯函数，不碰 PDF 也不碰 codex。 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTranslationSource,
  captionLineIndex,
  checkTranslation,
  countParagraphs,
  countSubstantialParagraphs,
  countWords,
  demoteHeadings,
  figureAnchor,
  findReferenceRange,
  geometricAnchor,
  hashText,
  isAnyHeading,
  isAppendixStart,
  isLetteredAppendixStart,
  isSubstantialParagraph,
  isReferencesStart,
  isTopSectionHeading,
  joinChunks,
  paragraphSpans,
  placeholdersIn,
  tooShallowHeadings,
  regionColumn,
  splitIntoChunks,
  splitReferences,
  stripOuterFence,
  stripTrailingReferencesHeading,
} from "../src/core/chunking.ts";
import type { SourceDoc, SourceFigure, SourcePage } from "../src/core/chunking.ts";
import type { TextLine } from "../src/core/pdf-layout.ts";

function line(text: string, y: number, opts: Partial<TextLine> = {}): TextLine {
  return { text, x0: 50, x1: 450, y, fontSize: 10, column: 0, ...opts };
}

/** 一页：正文两段 + 图注 + 图后正文。y 间距刻意做成「段内 12、段间 56/60」。 */
function samplePage(): SourcePage {
  return {
    index: 1,
    width: 500,
    height: 700,
    twoColumn: false,
    lines: [
      line("1. Introduction", 680),
      line("This is the first paragraph of the body text.", 668),
      line("It continues on a second line of the same paragraph.", 656),
      line("Fig. 2. Architecture of the proposed module.", 600),
      line("A second body paragraph that comes after the figure.", 540),
    ],
  };
}

const figure2: SourceFigure = {
  page: 1,
  bbox: { x0: 60, y0: 610, x1: 440, y1: 650 },
  kind: "figure",
  caption: "Fig. 2. Architecture of the proposed module.",
  label: "2",
};

test("paragraphSpans：段落文本与行号区间都对得上", () => {
  const spans = paragraphSpans(samplePage().lines);
  assert.equal(spans.length, 3);
  assert.deepEqual(
    spans.map((s) => [s.start, s.end]),
    [
      [0, 3],
      [3, 4],
      [4, 5],
    ]
  );
  assert.equal(spans[1].text, "Fig. 2. Architecture of the proposed module.");
});

test("captionLineIndex：按图注原文反查到图注行", () => {
  const page = samplePage();
  assert.equal(captionLineIndex(figure2, page), 3);
  assert.equal(captionLineIndex({ ...figure2, caption: undefined }, page), null);
});

test("geometricAnchor：无图注时按阅读顺序插在图区之后的第一行前", () => {
  const page = samplePage();
  const noCaption: SourceFigure = { ...figure2, caption: undefined, label: undefined };
  assert.equal(geometricAnchor(noCaption, page), 3);
  // 图区在页面最下方 → 插到页尾
  assert.equal(geometricAnchor({ ...noCaption, bbox: { x0: 60, y0: 20, x1: 440, y1: 80 } }, page), 5);
  assert.equal(figureAnchor(noCaption, page), 3);
});

test("regionColumn：双栏页按中心判栏，通栏图算左栏", () => {
  const page: SourcePage = { ...samplePage(), twoColumn: true };
  assert.equal(regionColumn({ ...figure2, bbox: { x0: 260, y0: 100, x1: 480, y1: 200 } }, page), 1);
  assert.equal(regionColumn({ ...figure2, bbox: { x0: 20, y0: 100, x1: 240, y1: 200 } }, page), 0);
  // 通栏（>60% 页宽）
  assert.equal(regionColumn({ ...figure2, bbox: { x0: 20, y0: 100, x1: 480, y1: 200 } }, page), 0);
  // 单栏页恒为 0
  assert.equal(regionColumn({ ...figure2, bbox: { x0: 260, y0: 100, x1: 480, y1: 200 } }, samplePage()), 0);
});

test("buildTranslationSource：占位符落在图注段落之前，编号从 1 起", () => {
  const doc: SourceDoc = { pageCount: 1, pages: [samplePage()] };
  const built = buildTranslationSource(doc, [figure2]);
  const paragraphs = built.text.split("\n\n");
  assert.deepEqual(paragraphs, [
    "1. Introduction This is the first paragraph of the body text. It continues on a second line of the same paragraph.",
    "[[FIGURE:1]]",
    "Fig. 2. Architecture of the proposed module.",
    "A second body paragraph that comes after the figure.",
  ]);
  assert.deepEqual(built.figures.map((f) => f.n), [1]);
  assert.equal(built.paragraphCount, 3);
  assert.equal(built.references, "");
  assert.equal(built.droppedFigures, 0);
});

test("buildTranslationSource：多图按出现顺序连续编号", () => {
  const page: SourcePage = {
    index: 1,
    width: 500,
    height: 700,
    twoColumn: false,
    lines: [
      line("Table 1. Datasets used in the study.", 680),
      line("Body text between the two exhibits.", 620),
      line("Fig. 3. Overview of the pipeline.", 560),
    ],
  };
  const table: SourceFigure = {
    page: 1,
    bbox: { x0: 60, y0: 690, x1: 440, y1: 695 },
    kind: "table",
    caption: "Table 1. Datasets used in the study.",
    label: "1",
  };
  const fig: SourceFigure = {
    page: 1,
    bbox: { x0: 60, y0: 570, x1: 440, y1: 600 },
    kind: "figure",
    caption: "Fig. 3. Overview of the pipeline.",
    label: "3",
  };
  const built = buildTranslationSource({ pageCount: 1, pages: [page] }, [fig, table]);
  assert.deepEqual(placeholdersIn(built.text), [1, 2]);
  assert.equal(built.figures[0].figure.label, "1");
  assert.equal(built.figures[1].figure.label, "3");
});

test("isReferencesStart / isAppendixStart", () => {
  assert.equal(isReferencesStart("References"), true);
  assert.equal(isReferencesStart("Bibliography"), true);
  assert.equal(isReferencesStart("参考文献"), true);
  assert.equal(isReferencesStart("References [1] Quill, Y. et al. Some paper. 2026."), true);
  assert.equal(isReferencesStart("References Quill, Y., Reed, M. Some paper. 2026."), true);
  assert.equal(isReferencesStart("References to prior work show that the method works well."), false);
  assert.equal(isReferencesStart("We follow the references given by the authors."), false);
  assert.equal(isAppendixStart("Appendix A. Implementation details"), true);
  assert.equal(isAppendixStart("附录 A 实现细节"), true);
  assert.equal(isAppendixStart("A short appendix is provided"), false);
});

test("isLetteredAppendixStart：ICLR/NeurIPS 版式的字母编号裸标题", () => {
  // 裸字母 + 全大写标题：ICLR 的一级附录标题
  assert.equal(isLetteredAppendixStart("A RELATED WORK"), true);
  assert.equal(isLetteredAppendixStart("B EXPERIMENTAL DETAILS"), true);
  assert.equal(isLetteredAppendixStart("C ADDITIONAL RESULTS ON FOLD"), true);
  // 带 `.数字` 的二级标题不要求全大写
  assert.equal(isLetteredAppendixStart("A.1 Datasets"), true);
  assert.equal(isLetteredAppendixStart("B.2.1 Training setup"), true);
  assert.equal(isLetteredAppendixStart("A.1. Datasets"), true);
  // 反例：参考文献条目里形如 `A. Author, …` 的开头（点后面不是数字）
  assert.equal(isLetteredAppendixStart("A. Vell, K. Moss, T. Quill. Counting the leaves of a paper forest. 2018."), false);
  assert.equal(isLetteredAppendixStart("A Dune, N Vale, N Reed. A map of folded rivers. 2017."), false);
  // 反例：裸字母开头但不是全大写的正文句子
  assert.equal(isLetteredAppendixStart("A short appendix is provided at the end."), false);
  assert.equal(isLetteredAppendixStart("A Seasonal Multi-layer Field Guide"), false);
  // 反例：太长的段落不是标题
  assert.equal(isLetteredAppendixStart("A ".concat("VERY LONG ALL CAPS LINE ".repeat(8))), false);
  // 老形态照旧
  assert.equal(isAppendixStart("Appendix A"), true);
  assert.equal(isAppendixStart("Appendix A. Implementation details"), true);
  assert.equal(isAppendixStart("A RELATED WORK"), true);
  assert.equal(isAppendixStart("A. Vell, K. Moss. Counting the leaves of a paper forest. 2018."), false);
});

test("findReferenceRange：ICLR 版式的字母编号附录终止参考文献段", () => {
  const paragraphs = [
    "1 INTRODUCTION",
    "Body one.",
    "5 CONCLUSION",
    "Body two.",
    "REFERENCES",
    "A. Vell, K. Moss, T. Quill. Counting the leaves of a paper forest. 2018.",
    "A Dune, N Vale, N Reed. A map of folded rivers. Paperland, 2017.",
    "A RELATED WORK",
    "Appendix body about related work.",
    "A.1 Datasets",
    "We use LUMA and FOLD.",
  ];
  const range = findReferenceRange(paragraphs);
  // 参考文献只有两条，附录从 `A RELATED WORK` 起恢复
  assert.deepEqual(range, { start: 4, end: 7 });
  const { body, references } = splitReferences(paragraphs.join("\n\n"));
  assert.equal(body.includes("A RELATED WORK"), true);
  assert.equal(body.includes("A.1 Datasets"), true);
  assert.equal(body.includes("We use LUMA and FOLD."), true);
  assert.equal(references.includes("A. Vell"), true);
  assert.equal(body.includes("A. Vell"), false);
});

test("isTopSectionHeading：字母编号附录一级标题算边界，二级不算", () => {
  assert.equal(isTopSectionHeading("A RELATED WORK"), true);
  assert.equal(isTopSectionHeading("A.1 Datasets"), false);
  assert.equal(isTopSectionHeading("2.1 Method"), false);
  // 两级都要能被 isAnyHeading 认出来，否则附录块的 lastHeading 会退回参考文献之前
  assert.equal(isAnyHeading("A RELATED WORK"), true);
  assert.equal(isAnyHeading("A.1 Datasets"), true);
});

test("findReferenceRange：取最后一个标题，附录不算参考文献", () => {
  const paragraphs = [
    "1. Introduction",
    "Body one.",
    "We compare against the references listed by prior work.",
    "4. Conclusion",
    "Body two.",
    "References",
    "[1] A. Author. Paper one. 2026.",
    "[2] B. Author. Paper two. 2026.",
    "Appendix A. Extra experiments",
    "Appendix body.",
  ];
  const range = findReferenceRange(paragraphs);
  assert.deepEqual(range, { start: 5, end: 8 });
});

test("findReferenceRange：没有参考文献时返回 null", () => {
  assert.equal(findReferenceRange(["1. Intro", "Body.", "2. Method", "Body."]), null);
});

test("splitReferences：正文保留附录，参考文献单独取出", () => {
  const text = [
    "1. Introduction",
    "Body one.",
    "4. Conclusion",
    "Body two.",
    "References",
    "[1] A. Author. Paper one. 2026.",
    "Appendix A. Extra experiments",
    "Appendix body.",
  ].join("\n\n");
  const { body, references } = splitReferences(text);
  assert.equal(body.includes("Appendix A. Extra experiments"), true);
  assert.equal(body.includes("[1] A. Author"), false);
  assert.equal(references, "References\n\n[1] A. Author. Paper one. 2026.");
});

test("isTopSectionHeading / isAnyHeading", () => {
  assert.equal(isTopSectionHeading("3. Method"), true);
  assert.equal(isTopSectionHeading("3.2 Flexible Context Management"), false);
  assert.equal(isTopSectionHeading("Abstract"), true);
  assert.equal(isTopSectionHeading("Appendix B. Hyper-parameters"), true);
  assert.equal(isTopSectionHeading("This is a normal sentence in the body that runs long enough."), false);
  assert.equal(isAnyHeading("3.2 Flexible Context Management"), true);
  assert.equal(isAnyHeading("A.1 Extra ablations"), true);
  assert.equal(isAnyHeading("Acknowledgements"), true);
});

test("splitIntoChunks：只在一级章节边界断开，携带上一块最后一个标题", () => {
  const paragraphs: string[] = [];
  for (const n of [1, 2, 3]) {
    paragraphs.push(`${n}. Section ${n}`);
    paragraphs.push(`${"word ".repeat(40).trim()}`);
    paragraphs.push(`${n}.1 Subsection ${n}`);
    paragraphs.push(`${"word ".repeat(40).trim()}`);
  }
  const chunks = splitIntoChunks(paragraphs.join("\n\n"), 100);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].text.startsWith("1. Section 1"), true);
  assert.equal(chunks[1].text.startsWith("2. Section 2"), true);
  // 上一块的**最后一个**标题（REPORT §7.1 的坑）
  assert.equal(chunks[0].lastHeading, "1.1 Subsection 1");
  assert.equal(chunks[1].lastHeading, "2.1 Subsection 2");
  assert.deepEqual(chunks.map((c) => c.index), [1, 2, 3]);
});

test("splitIntoChunks：装得下就不切；单章超限也不从中间劈开", () => {
  const short = "1. Intro\n\nsome words here\n\n2. Method\n\nmore words here";
  assert.equal(splitIntoChunks(short, 6000).length, 1);
  const huge = `1. Intro\n\n${"word ".repeat(500).trim()}`;
  const chunks = splitIntoChunks(huge, 100);
  assert.equal(chunks.length, 1, "单个一级章节超限时不切开");
});

test("splitIntoChunks：记录本块的占位符编号", () => {
  const text = "1. Intro\n\nbody\n\n[[FIGURE:1]]\n\nFig. 1. Caption.\n\n2. Method\n\n[[FIGURE:2]]\n\nbody";
  const chunks = splitIntoChunks(text, 5);
  assert.deepEqual(chunks[0].placeholders, [1]);
  assert.deepEqual(chunks[1].placeholders, [2]);
});

test("countWords / countParagraphs / placeholdersIn", () => {
  assert.equal(countWords("a b  c\nd"), 4);
  assert.equal(countParagraphs("一段\n\n[[FIGURE:1]]\n\n二段\n\n\n三段"), 3);
  assert.deepEqual(placeholdersIn("x [[FIGURE:3]] y [[FIGURE:1]]"), [3, 1]);
});

test("isSubstantialParagraph：过掉抽取碎片、页眉、标题与占位符", () => {
  assert.equal(isSubstantialParagraph("6"), false);
  assert.equal(isSubstantialParagraph("Z. Vale et al."), false);
  assert.equal(isSubstantialParagraph("[[FIGURE:2]]"), false);
  assert.equal(isSubstantialParagraph("## 3. 方法"), false);
  assert.equal(isSubstantialParagraph("a b c d e f g h i j k"), true);
  assert.equal(isSubstantialParagraph("短句。"), false);
  assert.equal(isSubstantialParagraph("这是一段足够长的中文正文，超过二十个汉字才会被算作实质段落。"), true);
  const text = "6\n\nZ. Vale et al.\n\na b c d e f g h i j k\n\n[[FIGURE:1]]";
  assert.equal(countSubstantialParagraphs(text), 1);
});

test("stripTrailingReferencesHeading / stripOuterFence / joinChunks", () => {
  assert.equal(stripTrailingReferencesHeading("正文\n\n## References\n"), "正文");
  assert.equal(stripTrailingReferencesHeading("正文\n\n## 结论\n\n收尾"), "正文\n\n## 结论\n\n收尾");
  assert.equal(stripOuterFence("```markdown\n# 标题\n```"), "# 标题");
  assert.equal(stripOuterFence("# 标题"), "# 标题");
  assert.equal(joinChunks(["块一\n", "", "```md\n块二\n```"]), "块一\n\n块二");
});

test("checkTranslation：段落数、占位符顺序、标题计数", () => {
  const source = "1. Intro\n\nbody one\n\n[[FIGURE:1]]\n\nFig. 1. Caption.\n\n2. Method\n\nbody two";
  const good = "# 题目\n\n## 1. 引言\n\n正文一\n\n[[FIGURE:1]]\n\n**图 1** 图注。\n\n## 2. 方法\n\n正文二";
  const check = checkTranslation(source, good);
  assert.equal(check.sourceParagraphs, 5);
  assert.equal(check.translatedParagraphs, 6);
  // 实质段落：碎片与标题不计
  assert.equal(check.substantialSource, 0);
  assert.equal(check.substantialTranslated, 0);
  assert.deepEqual(check.sourcePlaceholders, [1]);
  assert.deepEqual(check.translatedPlaceholders, [1]);
  assert.equal(check.placeholdersOk, true);
  assert.deepEqual(check.headingCounts, { h1: 1, h2: 2, h3: 0, h4: 0 });
  assert.equal(check.sourceHeadings, 2);
  assert.equal(check.paragraphDelta, 0);
});

test("checkTranslation：占位符缺失 / 多出 / 乱序都能报出来", () => {
  const source = "[[FIGURE:1]]\n\na\n\n[[FIGURE:2]]\n\nb";
  const missing = checkTranslation(source, "[[FIGURE:1]]\n\nA\n\nB");
  assert.equal(missing.placeholdersOk, false);
  assert.deepEqual(missing.missingPlaceholders, [2]);
  const extra = checkTranslation(source, "[[FIGURE:1]]\n\n[[FIGURE:2]]\n\n[[FIGURE:9]]");
  assert.deepEqual(extra.extraPlaceholders, [9]);
  const swapped = checkTranslation(source, "[[FIGURE:2]]\n\na\n\n[[FIGURE:1]]\n\nb");
  assert.equal(swapped.placeholdersOk, false);
  assert.deepEqual(swapped.missingPlaceholders, []);
});

test("hashText：同文同键、异文异键、稳定不变", () => {
  assert.equal(hashText("abc"), hashText("abc"));
  assert.notEqual(hashText("abc"), hashText("abd"));
  assert.match(hashText("abc"), /^[0-9a-f]{16}$/);
  assert.notEqual(hashText(""), hashText("中文"));
  assert.equal(hashText("中文 mixed 内容"), hashText("中文 mixed 内容"));
});

// ── 标题降级（0.2.0，SPEC §10.1）──────────────────────────────────────

test("demoteHeadings：删掉开头的 `# 题名`，其余整体降到 ### 起", () => {
  const md = ["# 一篇论文的中文题名", "", "摘要正文。", "", "## 1 引言", "", "第一段。", "", "### 1.1 背景", "", "第二段。"].join("\n");
  const out = demoteHeadings(md);
  assert.equal(out.includes("一篇论文的中文题名"), false, "题目整行删掉");
  assert.equal(out.includes("### 1 引言"), true);
  assert.equal(out.includes("#### 1.1 背景"), true);
  assert.deepEqual(tooShallowHeadings(out), []);
});

test("demoteHeadings：模型已经按 ### / #### 输出时原样不动", () => {
  const md = ["### 1 引言", "", "第一段。", "", "#### 1.1 背景", "", "第二段。"].join("\n");
  assert.equal(demoteHeadings(md), md);
});

test("demoteHeadings：没有题目、只有 ## 时整体平移一级", () => {
  const md = "## 2 方法\n\n正文。\n\n### 2.1 细节\n\n正文。";
  const out = demoteHeadings(md);
  assert.equal(out, "### 2 方法\n\n正文。\n\n#### 2.1 细节\n\n正文。");
});

test("demoteHeadings：代码围栏里的 # 不当标题", () => {
  const md = ["## 章节", "", "```python", "# 这是注释", "x = 1", "```", "", "正文。"].join("\n");
  const out = demoteHeadings(md);
  assert.equal(out.includes("### 章节"), true);
  assert.equal(out.includes("# 这是注释"), true, "围栏里的注释原样保留");
  assert.equal(out.includes("### 这是注释"), false);
});

test("demoteHeadings：六级封顶，不会溢出", () => {
  const out = demoteHeadings("## a\n\n###### f");
  assert.equal(out.split("\n")[0], "### a");
  assert.equal(out.split("\n")[2], "###### f");
});

test("tooShallowHeadings：认得出漏网的 # 与 ##", () => {
  assert.deepEqual(tooShallowHeadings("### 好的\n\n## 不好的\n\n正文"), ["## 不好的"]);
  assert.deepEqual(tooShallowHeadings("### 好的\n\n#### 也好"), []);
});
