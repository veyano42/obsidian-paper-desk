import test from "node:test";
import assert from "node:assert/strict";
import {
  countByGroup,
  mergeGroups,
  DEFAULT_SORT,
  abbreviateAuthors,
  buildRow,
  buildRows,
  detectBadges,
  filterRows,
  formatElapsed,
  isTranslationNote,
  legacyTranslationName,
  matchesQuery,
  nextSortState,
  normalizeAuthors,
  normalizeShortTitle,
  sortRows,
} from "../src/core/manager-model.ts";
import type { PaperRowInput } from "../src/core/manager-model.ts";

function input(over: Partial<PaperRowInput> & { basename: string }): PaperRowInput {
  return {
    path: `Papers/Notes/${over.basename}.md`,
    frontmatter: {},
    headings: [],
    ...over,
  };
}

test("简称独立于正式题名与路径；两种名称和原搜索字段均可命中", () => {
  const row = buildRow(input({ basename: "full-title", frontmatter: {
    title: "Multi-layer lantern pattern discovery", short_title: "  GLINT+  ",
    authors: ["Kiri Moss"], venue: "Lantern Review",
  } }));
  assert.equal(row.title, "Multi-layer lantern pattern discovery");
  assert.equal(row.shortTitle, "GLINT+");
  assert.equal(row.displayTitle, "GLINT+");
  assert.equal(row.path, "Papers/Notes/full-title.md");
  for (const q of ["glint+", "Multi-layer", "pattern Moss", "lantern", "GLINT+ discovery"]) {
    assert.equal(matchesQuery(row, q), true, q);
  }
  assert.equal(matchesQuery(row, "GLINT2"), false);
});

test("空、缺失或畸形简称回退正式题名；手工名称只整理空白", () => {
  for (const value of [undefined, null, "", "  ", 2026, ["INK"], { title: "INK" }]) {
    const row = buildRow(input({ basename: "file", frontmatter: { title: "正式题名", short_title: value } }));
    assert.equal(row.shortTitle, "");
    assert.equal(row.displayTitle, "正式题名");
  }
  assert.equal(normalizeShortTitle("  我的 纸艺\n论文 +  "), "我的 纸艺 论文 +");
  assert.equal(buildRow(input({ basename: "file" })).displayTitle, "file");
});

test("按名称排序优先简称，重复简称仍按全名/路径稳定区分，日期排序保持原义", () => {
  const make = (basename: string, title: string, short_title: string, added: string) =>
    buildRow(input({ basename, frontmatter: { title, short_title, added } }));
  const a = make("a", "Z full title", "A model", "2026-10-10");
  const b = make("b", "B full title", "", "2026-10-12");
  const c = make("c", "A full title", "A model", "2026-10-11");
  const d = make("d", "A full title", "A model", "2026-10-11");
  assert.deepEqual(sortRows([d,b,a,c], {key:"title",dir:"asc"}).map(r => r.basename), ["c","d","a","b"]);
  assert.deepEqual(sortRows([d,b,a,c], {key:"title",dir:"desc"}).map(r => r.basename), ["b","c","d","a"]);
  assert.deepEqual(sortRows([a,b,c], DEFAULT_SORT).map(r => r.basename), ["b","c","a"]);
});

// ── 作者缩写 ────────────────────────────────────────────────────────────

test("abbreviateAuthors：0 / 1 / N 人", () => {
  assert.equal(abbreviateAuthors([]), "");
  assert.equal(abbreviateAuthors(["Mira Quill"]), "Mira Quill");
  assert.equal(abbreviateAuthors(["Mira Quill", "Tali Vell"]), "Mira Quill 等 2 人");
  assert.equal(abbreviateAuthors(["Mira Quill", "Tali Vell", "Pip-Rae Dune"]), "Mira Quill 等 3 人");
});

test("normalizeAuthors：列表、单行字符串、顿号逗号分号与 and 都能切开", () => {
  assert.deepEqual(normalizeAuthors(["A", " B ", ""]), ["A", "B"]);
  assert.deepEqual(normalizeAuthors("张三、李四"), ["张三", "李四"]);
  assert.deepEqual(normalizeAuthors("A, B; C"), ["A", "B", "C"]);
  assert.deepEqual(normalizeAuthors("Alice and Bob"), ["Alice", "Bob"]);
  assert.deepEqual(normalizeAuthors(undefined), []);
  assert.deepEqual(normalizeAuthors(null), []);
});

// ── 徽章 ────────────────────────────────────────────────────────────────

test("detectBadges：四个产物各认各的判据", () => {
  const badges = detectBadges(
    input({
      basename: "MossQuill",
      frontmatter: { codex_thread: "example-thread" },
      headings: [
        { level: 2, heading: "摘要" },
        { level: 2, heading: "讲解" },
        { level: 2, heading: "章节概括" },
        { level: 2, heading: "中文译文" },
      ],
    })
  );
  assert.deepEqual(badges, {
    translated: true,
    summarized: true,
    explained: true,
    qa: true,
    legacyTranslation: false,
  });
});

test("detectBadges：讲解认 `## 讲解`，别的产物小节不顶替（0.8.0，SPEC §10.9）", () => {
  const on = detectBadges(input({ basename: "Reed-Atlas", headings: [{ level: 2, heading: "讲解" }] }));
  assert.equal(on.explained, true);
  assert.equal(on.summarized, false, "讲解不算概括");

  const off = detectBadges(
    input({ basename: "Reed-Atlas", headings: [{ level: 2, heading: "章节概括" }] })
  );
  assert.equal(off.explained, false, "只有概括时「讲」不亮");

  // 与其他徽章一致：层级不卡死，用户手写成 `### 讲解` 也认
  const manual = detectBadges(input({ basename: "Reed-Atlas", headings: [{ level: 3, heading: "讲解" }] }));
  assert.equal(manual.explained, true);
});

test("detectBadges：问答有 `## 问答` 小节或有 codex_thread 都算（0.6.0）", () => {
  // 只有小节：线程早就随进程没了，笔记里的问答记录还在
  const bySection = detectBadges(
    input({ basename: "MossQuill", headings: [{ level: 2, heading: "问答" }] })
  );
  assert.equal(bySection.qa, true);

  // 只有线程：刚问完第一轮、还没落笔（或写入失败）
  const byThread = detectBadges(input({ basename: "MossQuill", frontmatter: { codex_thread: "example-thread" } }));
  assert.equal(byThread.qa, true);
});

test("detectBadges：没有小节、codex_thread 为空串就不亮", () => {
  const badges = detectBadges(
    input({ basename: "空的", frontmatter: { codex_thread: "  " }, headings: [{ level: 2, heading: "摘要" }] })
  );
  assert.deepEqual(badges, {
    translated: false,
    summarized: false,
    explained: false,
    qa: false,
    legacyTranslation: false,
  });
});

test("detectBadges：旧的独立译文笔记也算有译文，并标出来源", () => {
  const legacy = detectBadges(input({ basename: "Reed-Atlas", hasLegacyTranslation: true }));
  assert.equal(legacy.translated, true);
  assert.equal(legacy.legacyTranslation, true);

  // 笔记里已经有 `## 中文译文` 时不再算「旧文件」
  const both = detectBadges(
    input({ basename: "Reed-Atlas", hasLegacyTranslation: true, headings: [{ level: 2, heading: "中文译文" }] })
  );
  assert.equal(both.translated, true);
  assert.equal(both.legacyTranslation, false);
});

test("legacyTranslationName / isTranslationNote：旧译文命名约定", () => {
  assert.equal(legacyTranslationName("Reed-Atlas"), "Reed-Atlas 中文翻译");
  assert.equal(isTranslationNote("Reed-Atlas 中文翻译"), true);
  assert.equal(isTranslationNote("Reed-Atlas"), false);
});

// ── 行组装 ──────────────────────────────────────────────────────────────

test("buildRow：title 为空退回文件名，年份能从字符串里取，pdf 为空是 null", () => {
  const row = buildRow(
    input({
      basename: "MossQuill",
      frontmatter: { authors: ["Mira-Lyn Quill", "Pax Reed"], year: "2025 年", venue: "FOLD" },
    })
  );
  assert.equal(row.title, "MossQuill");
  assert.equal(row.authorLabel, "Mira-Lyn Quill 等 2 人");
  assert.equal(row.year, 2025);
  assert.equal(row.venue, "FOLD");
  assert.equal(row.pdfPath, null);
  assert.equal(row.search.includes("mossquill"), true);
});

test("buildRows：旧的独立译文笔记不进列表", () => {
  const rows = buildRows([input({ basename: "Reed-Atlas" }), input({ basename: "Reed-Atlas 中文翻译" })]);
  assert.deepEqual(rows.map((r) => r.basename), ["Reed-Atlas"]);
});

// ── 搜索与筛选 ──────────────────────────────────────────────────────────

const ROWS = buildRows([
  input({
    basename: "MossQuill",
    frontmatter: {
      title: "MossQuill: A Seasonal Multi-layer Field Guide",
      authors: ["Mira-Lyn Quill", "Pax Reed"],
      year: 2025,
      venue: "FOLD",
      added: "2026-09-01",
    },
  }),
  input({
    basename: "Reed-Atlas",
    frontmatter: {
      title: "Reed-Atlas: A catalog of folded moon gardens",
      authors: ["Tali Vell"],
      year: 2024,
      venue: "arXiv preprint",
      added: "2026-09-04",
    },
  }),
  input({
    basename: "GlowFolio",
    frontmatter: { title: "GlowFolio", authors: ["Kiri Moss"], added: "2026-08-20" },
  }),
]);

test("matchesQuery：标题 / 作者 / venue 命中，多词与顺序无关，大小写不敏感", () => {
  const mossquill = ROWS[0];
  assert.equal(matchesQuery(mossquill, ""), true);
  assert.equal(matchesQuery(mossquill, "mossquill"), true);
  assert.equal(matchesQuery(mossquill, "quill"), true);
  assert.equal(matchesQuery(mossquill, "fold"), true);
  assert.equal(matchesQuery(mossquill, "FOLD mossquill"), true);
  assert.equal(matchesQuery(mossquill, "fold 不存在"), false);
  // 搜索只看标题 / 作者 / venue，日期不参与
  assert.equal(matchesQuery(mossquill, "2026-09"), false);
});

test("filterRows：不传条件全出，搜索词按标题 / 作者 / venue 过滤", () => {
  assert.equal(filterRows(ROWS).length, 3);
  assert.deepEqual(filterRows(ROWS, { query: "atlas" }).map((r) => r.basename), ["Reed-Atlas"]);
  assert.deepEqual(filterRows(ROWS, { query: "不存在的词" }), []);
});


// ── 排序 ────────────────────────────────────────────────────────────────

test("sortRows：默认按加入日期倒序", () => {
  assert.deepEqual(sortRows(ROWS, DEFAULT_SORT).map((r) => r.basename), ["Reed-Atlas", "MossQuill", "GlowFolio"]);
});

test("sortRows：年份升降序，空值永远排最后", () => {
  assert.deepEqual(sortRows(ROWS, { key: "year", dir: "asc" }).map((r) => r.basename), [
    "Reed-Atlas",
    "MossQuill",
    "GlowFolio",
  ]);
  // 倒序只翻有值的部分，没有年份的 GlowFolio 还在最后
  assert.deepEqual(sortRows(ROWS, { key: "year", dir: "desc" }).map((r) => r.basename), [
    "MossQuill",
    "Reed-Atlas",
    "GlowFolio",
  ]);
});

test("sortRows：按分组升降序，未分组永远排最后（0.7.0 列头排序）", () => {
  const mk = (basename: string, group: string) =>
    buildRow({ path: basename, basename, frontmatter: { title: basename, group }, headings: [] });
  const rows = [mk("C", "综述"), mk("A", "INK 材料"), mk("B", ""), mk("D", "经典")];
  assert.deepEqual(sortRows(rows, { key: "group", dir: "asc" }).map((r) => r.basename), [
    "D",
    "C",
    "A",
    "B",
  ]);
  // 翻面只翻有分组的那几行，未分组的 B 还在最后
  assert.deepEqual(sortRows(rows, { key: "group", dir: "desc" }).map((r) => r.basename), [
    "A",
    "C",
    "D",
    "B",
  ]);
});

test("nextSortState：分组列默认升序，再点翻成降序", () => {
  assert.deepEqual(nextSortState(DEFAULT_SORT, "group"), { key: "group", dir: "asc" });
  assert.deepEqual(nextSortState({ key: "group", dir: "asc" }, "group"), { key: "group", dir: "desc" });
});

test("sortRows：主键相同按标题稳定收敛，且不改动入参数组", () => {
  const rows = buildRows([
    input({ basename: "B", frontmatter: { title: "B", added: "2026-01-01" } }),
    input({ basename: "A", frontmatter: { title: "A", added: "2026-01-01" } }),
  ]);
  const before = rows.map((r) => r.basename);
  assert.deepEqual(sortRows(rows, { key: "added", dir: "desc" }).map((r) => r.basename), ["A", "B"]);
  assert.deepEqual(rows.map((r) => r.basename), before);
});

test("nextSortState：换列用该列默认方向，同列翻面", () => {
  assert.deepEqual(nextSortState(DEFAULT_SORT, "title"), { key: "title", dir: "asc" });
  assert.deepEqual(nextSortState(DEFAULT_SORT, "year"), { key: "year", dir: "desc" });
  assert.deepEqual(nextSortState(DEFAULT_SORT, "added"), { key: "added", dir: "asc" });
  assert.deepEqual(nextSortState({ key: "title", dir: "asc" }, "title"), { key: "title", dir: "desc" });
});

// ── 任务栏 ──────────────────────────────────────────────────────────────

test("formatElapsed：一分钟以内只写秒，之后写分秒且秒补零", () => {
  assert.equal(formatElapsed(0), "0 秒");
  assert.equal(formatElapsed(12_400), "12 秒");
  assert.equal(formatElapsed(59_000), "59 秒");
  assert.equal(formatElapsed(60_000), "1 分 00 秒");
  assert.equal(formatElapsed(185_000), "3 分 05 秒");
  assert.equal(formatElapsed(-5), "0 秒");
});


test("分组：group 属性归一、按分组过滤、计数与顺序合并", () => {
  const mk = (path: string, group: unknown) =>
    buildRow({ path, basename: path, frontmatter: { title: path, group }, headings: [] });
  const rows = [mk("a", "手工纸艺"), mk("b", " 手工纸艺 "), mk("c", null), mk("d", 12), mk("e", "INK")];
  assert.deepEqual(rows.map((r) => r.group), ["手工纸艺", "手工纸艺", "", "12", "INK"]);
  assert.deepEqual(filterRows(rows, { group: "手工纸艺" }).map((r) => r.path), ["a", "b"]);
  assert.deepEqual(filterRows(rows, { group: "" }).map((r) => r.path), ["c"]);
  assert.equal(filterRows(rows, { group: null }).length, 5);
  assert.deepEqual(countByGroup(rows), { "": 1, 手工纸艺: 2, "12": 1, INK: 1 });
  // 设置里的顺序优先，笔记里冒出来的补在后面，空名与重复丢掉
  assert.deepEqual(mergeGroups(["INK", "", "INK", "综述 "], rows), ["INK", "综述", "12", "手工纸艺"]);
});

// ── 系列（0.21.0）──────────────────────────────────────────────────────

import { compareSeriesNames, leadingCnNumber, mergeSeries, sectionRows } from "../src/core/manager-model.ts";

test("leadingCnNumber：读出名字开头的中文序数", () => {
  assert.equal(leadingCnNumber("一、早期样本"), 1);
  assert.equal(leadingCnNumber("七、旁支"), 7);
  assert.equal(leadingCnNumber("十、第十"), 10);
  assert.equal(leadingCnNumber("十二 x"), 12);
  assert.equal(leadingCnNumber("二十一、y"), 21);
  assert.equal(leadingCnNumber("一般方法"), null);
  assert.equal(leadingCnNumber("Benchmark"), null);
  assert.equal(leadingCnNumber(""), null);
});

test("compareSeriesNames：七个示例小节名按序数排，不按码位", () => {
  const sample = ["三、纸张分类", "一、早期样本", "七、旁支", "二、基础工作", "五、装订实验", "四、折叠方法", "六、应用场景"];
  assert.deepEqual([...sample].sort(compareSeriesNames), [
    "一、早期样本", "二、基础工作", "三、纸张分类", "四、折叠方法", "五、装订实验", "六、应用场景", "七、旁支",
  ]);
  // 带序数的在前，其余按中文序，数字按数值
  assert.deepEqual(["b10", "一、x", "b2"].sort(compareSeriesNames), ["一、x", "b2", "b10"]);
});

test("mergeSeries：设置顺序在前，发现的按自然顺序补后，空名与重复丢掉", () => {
  const mk = (basename: string, series: string) =>
    buildRow(input({ basename, frontmatter: { title: basename, group: "G", series } }));
  const rows = [mk("a", "二、乙"), mk("b", "一、甲"), mk("c", ""), mk("d", "自定义"), mk("e", "一、甲")];
  assert.deepEqual(mergeSeries(["自定义", " ", "自定义"], rows), ["自定义", "一、甲", "二、乙"]);
  assert.deepEqual(mergeSeries([], rows), ["一、甲", "二、乙", "自定义"]);
});

test("sectionRows：按 order 分节，未分系列最后，全无系列返回 null", () => {
  const mk = (basename: string, series: string) =>
    buildRow(input({ basename, frontmatter: { title: basename, group: "G", series } }));
  const rows = [mk("a", "二"), mk("b", "一"), mk("c", ""), mk("d", "三"), mk("e", "一")];
  const sections = sectionRows(rows, ["一", "二"]);
  assert.deepEqual(sections?.map((s) => [s.name, s.rows.map((r) => r.basename)]), [
    ["一", ["b", "e"]], ["二", ["a"]], ["三", ["d"]], ["", ["c"]],
  ]);
  assert.equal(sectionRows([mk("x", ""), mk("y", "")], []), null);
});

test("sortRows：主键相同时按路径（文件名前缀）而不是标题，给出阅读顺序", () => {
  const rows = buildRows([
    input({ basename: "02 LeafBell（2001）", frontmatter: { title: "Arranging Paper Bells…", added: "2026-10-01" } }),
    input({ basename: "01 Tracing the Paper Isles（2001）", frontmatter: { title: "Tracing the Paper…", added: "2026-10-01" } }),
    input({ basename: "10 WICK（2008）", frontmatter: { title: "A Library of Lanterns…", added: "2026-10-01" } }),
  ]);
  assert.deepEqual(sortRows(rows, DEFAULT_SORT).map((r) => r.basename.slice(0, 2)), ["01", "02", "10"]);
});
