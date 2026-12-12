/* 构建：src/ → main.js / styles.css（仓库根目录，也就是装进库里的那两个文件）。
   不压缩是刻意的：出问题时读发布出去的那个文件是最直接的排查手段。
   跑法：npm run build */
import { build } from "esbuild";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const result = await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  outfile: "main.js",
  format: "cjs",
  platform: "node",
  target: "es2020",
  external: ["obsidian", "electron"],
  minify: false,
  sourcemap: false,
  legalComments: "inline",
  banner: {
    js:
      "/* Paper Desk —— 由 src/ 构建而成，请勿直接编辑本文件。\n" +
      "   改代码去 src/，改样式去 src/styles/，然后 `npm run build`。\n" +
      "   刻意不压缩：读这个文件是排查线上问题最直接的手段。 */",
  },
});
if (result.warnings.length) for (const w of result.warnings) console.warn("⚠", w.text);

// styles.css：按文件名顺序拼接（00-、10-、20-…）。顺序即层叠，改顺序等于改样式。
const files = readdirSync("src/styles")
  .filter((n) => n.endsWith(".css"))
  .sort();
const css = files.map((n) => readFileSync(`src/styles/${n}`, "utf8")).join("\n");
writeFileSync("styles.css", css);

const js = readFileSync("main.js", "utf8");
console.log(`✓ main.js    ${js.split("\n").length} 行 / ${(js.length / 1024).toFixed(0)}KB`);
console.log(`✓ styles.css ${css.split("\n").length} 行 / ${(css.length / 1024).toFixed(0)}KB（${files.join(" + ")}）`);
