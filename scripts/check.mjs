/* 发布前自检（规格书 §7 列的全部断言，外加几条踩过的坑）。跑法：npm run check
   `npm run check` 会先跑 tsc --noEmit，再跑这个脚本。 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const fails = [];
const ok = (name) => console.log(`  ✓ ${name}`);
const bad = (name, detail) => {
  fails.push(name);
  console.log(`  ✗ ${name}\n      ${detail}`);
};

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const srcFiles = walk("src");
const tsFiles = srcFiles.filter((p) => p.endsWith(".ts"));
const cssFiles = srcFiles.filter((p) => p.endsWith(".css"));
const readAll = (files) => files.map((p) => ({ path: p, text: readFileSync(p, "utf8") }));

/* 注释里可以（也应该）写清楚禁令，扫描时先把注释去掉，只看真正的代码。
   够用就行：块注释 + 行注释，不处理字符串里的 // */
const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const readCode = (files) => readAll(files).map((f) => ({ path: f.path, text: stripComments(f.text) }));

// 1. main.js 能被 Node 解析
try {
  execFileSync(process.execPath, ["--check", "main.js"], { stdio: "pipe" });
  ok("main.js 语法");
} catch (e) {
  bad("main.js 语法", String(e.stderr || e.message).trim());
}

// 2. styles.css 括号配对
const css = readFileSync("styles.css", "utf8");
const open = (css.match(/{/g) || []).length;
const close = (css.match(/}/g) || []).length;
open === close ? ok("styles.css 括号配对") : bad("styles.css 括号配对", `{ ${open} 个，} ${close} 个`);

// 3. 版本三处一致：manifest / package / versions.json / CHANGELOG 首条
const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const versions = JSON.parse(readFileSync("versions.json", "utf8"));
const changelog = readFileSync("CHANGELOG.md", "utf8");
/* CHANGELOG 首条允许比 manifest 领先一版，前提是它标着「未发布 / Unreleased」——
   开发期的条目先写着，发版时才把三处版本号一起升上去。这种条目不参与版本一致性比对，
   往下找第一条已发布的条目来比。 */
const entries = [...changelog.matchAll(/^##\s+(\d+\.\d+\.\d+)\s*(?:—|-|–)?\s*(.*)$/gm)].map((m) => ({
  version: m[1],
  unreleased: /未发布|unreleased/i.test(m[2] ?? ""),
}));
const unreleased = entries[0]?.unreleased ? entries[0] : null;
const released = entries.find((e) => !e.unreleased);
if (
  manifest.version === pkg.version &&
  versions[manifest.version] === manifest.minAppVersion &&
  released &&
  released.version === manifest.version
) {
  ok(`版本一致 ${manifest.version}` + (unreleased ? `（CHANGELOG 已有未发布的 ${unreleased.version}）` : ""));
} else {
  bad(
    "版本一致",
    `manifest ${manifest.version} / package ${pkg.version} / versions.json ${JSON.stringify(versions)} / CHANGELOG 最新已发布 ${released?.version ?? "无"}`
  );
}

// 4. 0.11.0 起手机端也装（只读浏览），isDesktopOnly 必须为 false；
//    桌面专有能力（导入 / 扫描 / 抽取 / 自检）由 features/index.ts 按 Platform.isMobile 决定是否注册
manifest.isDesktopOnly === false
  ? ok("isDesktopOnly: false（手机端只读）")
  : bad("isDesktopOnly", "0.11.0 起手机端也装插件，必须为 false；桌面能力在 features/index.ts 里按平台注册");

// 5. src/ 里不出现 innerHTML：codex 的输出是不可信文本
{
  const hits = readCode(tsFiles).filter((f) => /\binnerHTML\b/.test(f.text));
  hits.length
    ? bad("无 innerHTML", hits.map((f) => f.path).join("、") + "：写 DOM 只用 createEl / setText / MarkdownRenderer")
    : ok("无 innerHTML");
}

// 6. spawn 不用 shell: true（参数里有论文标题、路径，走 shell 等于命令注入）
{
  const hits = readCode(tsFiles).filter((f) => /shell\s*:\s*true/.test(f.text));
  hits.length ? bad("spawn 不用 shell", hits.map((f) => f.path).join("、")) : ok("spawn 不用 shell");
}

// 7. 绝不出现 API key：codex 靠 ChatGPT 登录态，设 key 会走计费通道
{
  // 只看代码，不看注释；唯一允许的用法是 `delete env.XXX`（把继承来的变量抹掉）
  const offenders = [];
  for (const f of readCode([...tsFiles, ...cssFiles, "main.js", "styles.css"].map(String))) {
    const bad = f.text
      .split("\n")
      .filter((line) => /(OPENAI_API_KEY|CODEX_API_KEY)/.test(line))
      .filter((line) => !/delete\s+env\.(OPENAI_API_KEY|CODEX_API_KEY)\s*;?\s*$/.test(line.trim()));
    if (bad.length) offenders.push({ path: f.path, line: bad[0].trim() });
  }
  offenders.length
    ? bad("无 API key 变量", offenders.map((f) => `${f.path}: ${f.line}`).join("；"))
    : ok("无 API key 变量（只允许 delete env.XXX）");
}

// 8. 禁止 backdrop-filter：视图内的玻璃模糊会让 Obsidian 标签栏闪烁
/backdrop-filter\s*:/.test(css)
  ? bad("无 backdrop-filter", "styles.css 出现了 backdrop-filter，标签栏会闪")
  : ok("无 backdrop-filter");

// 8b. 颜色从核心变量取，不读库片段变量
/--vault-(apple|color)-/.test(css.replace(/\/\*[\s\S]*?\*\//g, ""))
  ? bad("不读库片段变量", "styles.css 出现了 --vault-apple-* / --vault-color-*")
  : ok("不读库片段变量");
// 8c. 不依赖已退役的主题与插件（0.16.0）
/glass-kit|gk-native|folder-cards|--pg-kit/.test(readFileSync("main.js", "utf8") + css)
  ? bad("不依赖 Glass Kit / Folder Cards / Paper Glass", "main.js 或 styles.css 仍引用 glass-kit / gk-native / folder-cards / --pg-kit")
  : ok("不依赖 Glass Kit / Folder Cards / Paper Glass");

// 9. 样式必须只用 --pd- 前缀的自定义属性（别借别的插件的令牌）
{
  const declared = new Set();
  const used = new Set();
  for (const { text } of readAll(cssFiles)) {
    for (const m of text.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) declared.add(m[1]);
    for (const m of text.matchAll(/var\((--[a-zA-Z0-9-]+)/g)) used.add(m[1]);
  }
  const wrongPrefix = [...declared].filter((n) => !n.startsWith("--pd-"));
  const foreign = [...used].filter((n) => !n.startsWith("--pd-") && !n.startsWith("--"));
  if (wrongPrefix.length || foreign.length) {
    bad("CSS 令牌前缀", `自定义属性必须以 --pd- 开头：${[...wrongPrefix, ...foreign].join("、")}`);
  } else {
    ok(`CSS 令牌前缀（${declared.size} 个 --pd-*）`);
  }
}

// 9b. Obsidian 的界面字号令牌只有四档，引用了不存在的档会静默回落（0.12.2 的 --font-ui-larger 让手机 h1 掉成 16px）
{
  const allowed = new Set(["--font-ui-smaller", "--font-ui-small", "--font-ui-medium", "--font-ui-large"]);
  const used = new Set([...css.matchAll(/var\((--font-ui-[a-z]+)/g)].map((m) => m[1]));
  const wrong = [...used].filter((n) => !allowed.has(n));
  wrong.length
    ? bad("字号令牌存在", `styles.css 引用了核心没有的界面字号令牌：${wrong.join("、")}（只有 smaller / small / medium / large）`)
    : ok(`字号令牌存在（${used.size} 档都在核心四档内）`);
}

// 10. 运行时零依赖：main.js 不许打进 pdfjs-dist / @napi-rs（那两个只给测试用）
{
  const js = readFileSync("main.js", "utf8");
  /require\(["'](pdfjs-dist|@napi-rs\/canvas)/.test(js) || /pdfjs-dist\/legacy/.test(js)
    ? bad("运行时零依赖", "main.js 里出现了 pdfjs-dist / @napi-rs/canvas；运行时必须走 loadPdfJs()")
    : ok("运行时零依赖（pdf.js 走 loadPdfJs）");
}

// 11. 中间产物不进库：src/ 里不许直接往库路径写大文件
{
  const hits = readCode(tsFiles).filter((f) => /iCloud~md~obsidian/.test(f.text));
  hits.length ? bad("无硬编码库路径", hits.map((f) => f.path).join("、")) : ok("无硬编码库路径");
}

/* 12. 不许动态 import "obsidian"（0.1.0 导入功能的根因）。
   插件是被 window.eval 成一个普通函数跑起来的，`require` 是注入的参数，
   而 import() 按文档 URL 解析裸说明符，必然抛
   TypeError: Failed to resolve module specifier 'obsidian'。
   顶层 import 会被 esbuild 编成 require，是安全的；这里只拦动态 import。 */
{
  const dynamic = /\bimport\s*\(\s*["']obsidian["']\s*\)/;
  const hits = readCode(tsFiles).filter((f) => dynamic.test(f.text));
  const built = dynamic.test(readFileSync("main.js", "utf8"));
  if (hits.length || built) {
    bad(
      "无动态 import(\"obsidian\")",
      `${hits.map((f) => f.path).join("、")}${built ? (hits.length ? " 及 " : "") + "main.js" : ""}` +
        "：改用 services/desktop.ts 的 requireObsidian()"
    );
  } else {
    ok('无动态 import("obsidian")');
  }
}

console.log(fails.length ? `\n✗ ${fails.length} 项未通过` : "\n✓ 全部通过");
process.exit(fails.length ? 1 : 0);
