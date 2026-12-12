import test from "node:test";
import assert from "node:assert/strict";
import {
  BUILTIN_TEMPLATE,
  arxivIdWithoutVersion,
  buildAbstractSection,
  buildNotePlan,
  cleanArxivId,
  cleanDoi,
  fallbackMetadata,
  fillEmptyFields,
  normalizeAbstract,
  normalizeMetadata,
  normalizeShoutingTitle,
  pdfHasNote,
  pdfsMissingNotes,
  sniffArxivId,
  stripTemplateHint,
  todayStamp,
  withAbstract,
} from "../src/core/paper-pipeline.ts";

// ── 元数据归一 ────────────────────────────────────────────────────────

// Fictional metadata and deliberately unassigned identifiers for parser tests.
const HEAD = `=== Page 1 ===

arXiv:9902.00001v1  [cs.DL]  12 Feb 2099

GlowFolio: building a lantern from folded river maps

Mira Quill, Pax Reed`;

test("sniffArxivId：从首页页眉抓 arXiv 编号", () => {
  assert.equal(sniffArxivId(HEAD), "9902.00001v1");
  assert.equal(sniffArxivId("arXiv: 9911.00002"), "9911.00002");
  assert.equal(sniffArxivId("没有编号"), null);
});

test("normalizeMetadata：arXiv 正则优先于模型输出", () => {
  const meta = normalizeMetadata(
    { title: "T", authors: [], year: 2026, abstract: "", arxiv_id: "9999.00001", doi: "", source: "", confidence: 0.9 },
    { arxivIdHint: "9902.00001v1", fallbackTitle: "文件名" }
  );
  assert.equal(meta.arxiv_id, "9902.00001v1");
  // source 缺失时按 arXiv 推导，且去掉版本后缀
  assert.equal(meta.source, "https://arxiv.org/abs/9902.00001");
});

test("normalizeMetadata：没有正则线索时用模型给的 arxiv_id", () => {
  const meta = normalizeMetadata({ arxiv_id: "arXiv: 9911.00002v2" }, { fallbackTitle: "x" });
  assert.equal(meta.arxiv_id, "9911.00002v2");
});

test("normalizeMetadata：脏数据一律退化，绝不抛错", () => {
  const meta = normalizeMetadata("不是对象", { fallbackTitle: "原文件名" });
  assert.deepEqual(meta, {
    title: "原文件名",
    authors: [],
    year: null,
    abstract: "",
    abstract_zh: "",
    arxiv_id: "",
    doi: "",
    source: "",
    confidence: 0,
  });

  const messy = normalizeMetadata(
    {
      title: "  换行\n的  标题 ",
      authors: ["Alice ", "", 42, "  Bob  "],
      year: "发表于 2024 年",
      doi: "https://doi.org/10.0000/example.folded-gardens",
      confidence: 7,
    },
    { fallbackTitle: "x" }
  );
  assert.equal(messy.title, "换行 的 标题");
  assert.deepEqual(messy.authors, ["Alice", "42", "Bob"]);
  assert.equal(messy.year, 2024);
  assert.equal(messy.doi, "10.0000/example.folded-gardens");
  assert.equal(messy.source, "https://doi.org/10.0000/example.folded-gardens");
  assert.equal(messy.confidence, 1);
});

// ── 全大写标题还原 ────────────────────────────────────────────────────

test("normalizeShoutingTitle：全大写句子转标题式", () => {
  assert.equal(
    normalizeShoutingTitle("A SEASONAL MULTI-LAYER FIELD GUIDE FOR TRACING LANTERNS"),
    "A Seasonal Multi-Layer Field Guide For Tracing Lanterns"
  );
  // 冒号后的首词照样大写
  assert.equal(
    normalizeShoutingTitle("MOSSQUILL: A SEASONAL FIELD GUIDE"),
    "Mossquill: A Seasonal Field Guide"
  );
  // 长标题同时包含冒号、连字符和缩写
  assert.equal(
    normalizeShoutingTitle(
      "MOSSQUILL: A SEASONAL MULTI-LAYER FIELD GUIDE FOR MAPPING THE GAP BETWEEN LANTERNS AND RGB SWATCHES"
    ),
    "Mossquill: A Seasonal Multi-Layer Field Guide For Mapping The Gap Between Lanterns And RGB Swatches"
  );
});

test("normalizeShoutingTitle：短的全大写缩写保留，常见短词不当缩写", () => {
  assert.equal(
    normalizeShoutingTitle("MAPPING THE GAP BETWEEN LANTERNS AND RGB SWATCHES"),
    "Mapping The Gap Between Lanterns And RGB Swatches"
  );
  assert.equal(
    normalizeShoutingTitle("LUX-4 AND SVG FOLDING FOR LANTERN DESIGN"),
    "LUX-4 And SVG Folding For Lantern Design"
  );
});

test("normalizeShoutingTitle：正常标题与混合大小写一字不改", () => {
  const normal = "A Map of Folded Rivers";
  assert.equal(normalizeShoutingTitle(normal), normal);
  const mixed = "MossQuill: A Seasonal Multi-Layer Field Guide for Tracing Lanterns and Ink";
  assert.equal(normalizeShoutingTitle(mixed), mixed);
  // 短标题（≤ 12 字符）不动，即使全大写
  assert.equal(normalizeShoutingTitle("LUMA-LARGE"), "LUMA-LARGE");
  // 全大写但含足量小写字母（占比 ≤ 90%）不动
  assert.equal(normalizeShoutingTitle("Reed-Atlas: A MOON GARDEN fr"), "Reed-Atlas: A MOON GARDEN fr");
  assert.equal(normalizeShoutingTitle(""), "");
});

test("normalizeMetadata：模型照抄的全大写标题会被兜底还原", () => {
  const meta = normalizeMetadata(
    { title: "A SEASONAL FIELD GUIDE FOR RGB SWATCHES" },
    { fallbackTitle: "x" }
  );
  assert.equal(meta.title, "A Seasonal Field Guide For RGB Swatches");
});

test("cleanDoi / cleanArxivId / arxivIdWithoutVersion", () => {
  assert.equal(cleanDoi("doi: 10.1/x"), "10.1/x");
  assert.equal(cleanDoi("https://dx.doi.org/10.1/x"), "10.1/x");
  assert.equal(cleanArxivId("arXiv:9911.00002v2"), "9911.00002v2");
  assert.equal(arxivIdWithoutVersion("9911.00002v2"), "9911.00002");
});

test("fallbackMetadata：解析失败时只剩原文件名与正则抓到的 id", () => {
  const meta = fallbackMetadata("Quill 等 - 2026 - GlowFolio", "9902.00001v1");
  assert.equal(meta.title, "Quill 等 - 2026 - GlowFolio");
  assert.equal(meta.arxiv_id, "9902.00001v1");
  assert.equal(meta.confidence, 0);
});

// ── 模板与正文 ────────────────────────────────────────────────────────

const REAL_TEMPLATE = `---
title:
authors:
year:
venue:
doi:
arxiv_id:
source:
pdf:
added:
tags:
  - 论文
---

> [!note] 建好笔记后，删掉这段提示
> 文件名与 \`title\` 一致，不带作者。

## 摘要
`;

test("stripTemplateHint：整块 callout 都要删掉，不能只删首行", () => {
  const out = stripTemplateHint(REAL_TEMPLATE);
  assert.ok(!out.includes("[!note]"));
  assert.ok(!out.includes("建好笔记后"));
  assert.ok(!out.includes("文件名与"));
  // frontmatter 与 `## 摘要` 原样保留
  assert.ok(out.startsWith("---\ntitle:\n"));
  assert.ok(out.includes("pdf:"));
  assert.ok(out.trimEnd().endsWith("## 摘要"));
  // 不留三连空行
  assert.ok(!/\n{3}/.test(out));
});

test("stripTemplateHint：没有 callout 的模板原样返回", () => {
  assert.equal(stripTemplateHint(BUILTIN_TEMPLATE), BUILTIN_TEMPLATE);
});

test("normalizeAbstract / withAbstract：一段一行，空摘要不动模板", () => {
  assert.equal(normalizeAbstract("第一段\n\n第二段\n"), "第一段\n\n第二段");
  const md = withAbstract("## 摘要\n", "A\nB");
  assert.equal(md, "## 摘要\n\nA\n\nB\n");
  assert.equal(withAbstract("## 摘要\n", "   "), "## 摘要\n");
  assert.equal(withAbstract("## 摘要\n", "   ", "   "), "## 摘要\n");
});

test("buildAbstractSection：中文在前，英文原文折叠在 quote callout 里", () => {
  const section = buildAbstractSection("First para.\nSecond para.", "第一段。\n第二段。");
  assert.equal(
    section,
    ["第一段。", "", "第二段。", "", "> [!quote]- 英文原文", "> First para.", ">", "> Second para."].join("\n")
  );
  // 段间的空引用行只含 `>`，不带尾随空格（否则 Obsidian 里是「行尾两空格」换行）
  assert.ok(!/>\s+\n/.test(section));
});

test("buildAbstractSection：缺译文退化为只写英文原文，缺原文只写译文", () => {
  assert.equal(buildAbstractSection("Only English.", ""), "Only English.");
  assert.equal(buildAbstractSection("Only English.", "   "), "Only English.");
  assert.equal(buildAbstractSection("Only English."), "Only English.");
  assert.equal(buildAbstractSection("", "只有中文。"), "只有中文。");
  assert.equal(buildAbstractSection("", ""), "");
});

test("withAbstract：中英对照整段写进 `## 摘要`，callout 不被后续小节吞掉", () => {
  const md = withAbstract("---\ntitle:\n---\n\n## 摘要\n", "En one.\nEn two.", "中一。\n中二。");
  assert.equal(
    md,
    "---\ntitle:\n---\n\n## 摘要\n\n中一。\n\n中二。\n\n> [!quote]- 英文原文\n> En one.\n>\n> En two.\n"
  );
});

// ── 笔记方案 ──────────────────────────────────────────────────────────

const META = normalizeMetadata(
  {
    title: "Reed-Atlas: A catalog of folded moon gardens",
    authors: ["Mira Quill", "Pax Reed"],
    year: 2026,
    abstract: "第一段。\n第二段。",
    arxiv_id: "",
    doi: "10.0000/example.folded-gardens",
    source: "",
    confidence: 0.98,
  },
  { fallbackTitle: "x" }
);

test("buildNotePlan：安全标题、目标路径、frontmatter 组装", () => {
  const plan = buildNotePlan({
    meta: META,
    today: "2026-09-04",
    notesFolder: "/Papers/Notes",
    pdfPath: "/Papers/Materials/Reed-Atlas - A catalog of folded moon gardens/Reed-Atlas - A catalog of folded moon gardens.pdf",
    template: REAL_TEMPLATE,
  });

  assert.equal(plan.title, "Reed-Atlas: A catalog of folded moon gardens");
  assert.equal(plan.safeName, "Reed-Atlas - A catalog of folded moon gardens");
  assert.equal(
    plan.pdfPath,
    "Papers/Materials/Reed-Atlas - A catalog of folded moon gardens/Reed-Atlas - A catalog of folded moon gardens.pdf"
  );
  assert.equal(plan.notePath, "Papers/Notes/Reed-Atlas - A catalog of folded moon gardens.md");

  // 键的顺序与模板一致，空字段（venue / arxiv_id）不出现
  assert.deepEqual(Object.keys(plan.frontmatter), [
    "title",
    "authors",
    "year",
    "doi",
    "source",
    "pdf",
    "added",
    "tags",
  ]);
  assert.equal(plan.frontmatter.added, "2026-09-04");
  assert.deepEqual(plan.frontmatter.tags, ["论文"]);
  assert.equal(plan.frontmatter.pdf, plan.pdfPath);
  assert.equal(plan.frontmatter.source, "https://doi.org/10.0000/example.folded-gardens");

  // 正文：callout 已删，摘要已写进 `## 摘要`
  assert.ok(!plan.noteText.includes("[!note]"));
  assert.ok(plan.noteText.includes("## 摘要\n\n第一段。\n\n第二段。"));
});

test("buildNotePlan：模板缺失时用内置模板；pdf 路径原样写入", () => {
  const plan = buildNotePlan({
    meta: META,
    today: "2026-09-04",
    notesFolder: "Papers/Notes",
    template: "",
    pdfPath: "Papers/Materials/Quill 等 - 2026 - Reed-atlas/Quill 等 - 2026 - Reed-atlas.pdf",
  });
  assert.ok(plan.noteText.startsWith("---\ntitle:\n"));
  assert.equal(plan.pdfPath, "Papers/Materials/Quill 等 - 2026 - Reed-atlas/Quill 等 - 2026 - Reed-atlas.pdf");
  assert.equal(plan.frontmatter.pdf, "Papers/Materials/Quill 等 - 2026 - Reed-atlas/Quill 等 - 2026 - Reed-atlas.pdf");
  // 笔记名仍然按标题走
  assert.equal(plan.notePath, "Papers/Notes/Reed-Atlas - A catalog of folded moon gardens.md");
});

test("todayStamp：本地时区的 YYYY-MM-DD", () => {
  assert.equal(todayStamp(new Date(2026, 8, 4, 13, 30)), "2026-09-04");
  assert.match(todayStamp(), /^\d{4}-\d{2}-\d{2}$/);
});

// ── 已有笔记：只补空字段 ──────────────────────────────────────────────

test("fillEmptyFields：非空不动、空的才补、用户自有字段保留", () => {
  const existing = {
    title: "用户手改过的题名",
    authors: [],
    year: null,
    venue: "Journal of Paper Gardens",
    zotero_key: "ABCD1234",
    status: "在读",
  };
  const { merged, written } = fillEmptyFields(existing, {
    title: "codex 的题名",
    authors: ["Mira Quill"],
    year: 2026,
    doi: "10.1/x",
    source: "",
    pdf: "Papers/PDF/x.pdf",
    tags: ["论文"],
  });

  assert.deepEqual(written, ["authors", "year", "doi", "pdf", "tags"]);
  assert.equal(merged.title, "用户手改过的题名");
  assert.equal(merged.venue, "Journal of Paper Gardens");
  assert.equal(merged.zotero_key, "ABCD1234");
  assert.deepEqual(merged.authors, ["Mira Quill"]);
  assert.equal(merged.year, 2026);
  // 空字符串不写
  assert.equal(merged.source, undefined);
  // 原对象不被改动
  assert.deepEqual(existing.authors, []);
});

// ── F6 扫描 ───────────────────────────────────────────────────────────

test("pdfHasNote / pdfsMissingNotes：安全标题同名或 pdf 字段指向都算已有笔记", () => {
  const notes = [
    { basename: "Reed-Atlas - A catalog of paper gardens", pdfPath: null },
    { basename: "别的笔记", pdfPath: "Papers/PDF/Quill 等 - 2026 - GlowFolio.pdf" },
  ];
  // 文件名 → 安全标题后与笔记同名
  assert.equal(pdfHasNote("Papers/PDF/Reed-Atlas: A catalog of paper gardens.pdf", notes), true);
  // pdf 字段指向
  assert.equal(pdfHasNote("Papers/PDF/Quill 等 - 2026 - GlowFolio.pdf", notes), true);
  assert.equal(pdfHasNote("Papers/PDF/vellum-lake.pdf", notes), false);

  assert.deepEqual(
    pdfsMissingNotes(
      [
        "Papers/PDF/vellum-lake.pdf",
        "Papers/PDF/Quill 等 - 2026 - GlowFolio.pdf",
        "Papers/PDF/子目录/new.pdf",
      ],
      notes
    ),
    ["Papers/PDF/vellum-lake.pdf", "Papers/PDF/子目录/new.pdf"]
  );
});
