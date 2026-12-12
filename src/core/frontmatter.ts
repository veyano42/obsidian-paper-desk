/* 纯文本层面的 Markdown 工具：安全标题、frontmatter 边界、图片占位符替换。
   小节（`## 摘要` / `## 章节概括` / `## 中文译文` / `## 问答`）的定位与按序写入在 src/core/sections.ts。
   零 Obsidian 依赖，可用 node 直接测。
   真正写 frontmatter 走 `app.fileManager.processFrontMatter`，封装在 src/services/notes.ts；
   本文件只提供不需要 Obsidian 的文本操作。 */

const ILLEGAL = /[/\\*?"<>|]/g;

/**
 * 文件名安全化。规则见规格书 §3：
 * 去掉 `/ \ : * ? " < > |` 与首尾空白，冒号替换为 ` -`，长度上限 120。
 */
export function safeTitle(raw: string, maxLength = 120): string {
  let s = (raw ?? "").replace(/\r?\n/g, " ");
  s = s.replace(/\s*:\s*/g, " - ");
  s = s.replace(ILLEGAL, "");
  s = s.replace(/\s+/g, " ").trim();
  // Obsidian 不接受以点开头/结尾的文件名
  s = s.replace(/^\.+/, "").replace(/\.+$/, "").trim();
  if (s.length > maxLength) s = s.slice(0, maxLength).trim();
  return s;
}

/** frontmatter 的字符范围（不含则返回 0/0），供小节操作跳过。 */
export function frontmatterEnd(markdown: string): number {
  if (!markdown.startsWith("---")) return 0;
  const m = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(\r?\n|$)/.exec(markdown);
  return m ? m[0].length : 0;
}

/**
 * 把译文里的 `[[FIGURE:3]]` 占位符换成真实图片引用。
 * resolve 返回 null 表示该编号没有对应图片，占位符原样保留（供上层校验后报错）。
 */
export function replaceFigurePlaceholders(markdown: string, resolve: (index: number) => string | null): string {
  return markdown.replace(/\[\[FIGURE:(\d+)\]\]/g, (whole, n: string) => {
    const file = resolve(Number(n));
    return file === null ? whole : `![[${file}]]`;
  });
}

/** 还有没有没换掉的占位符？（F3 验收项） */
export function remainingPlaceholders(markdown: string): number[] {
  const out: number[] = [];
  const re = /\[\[FIGURE:(\d+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown)) !== null) out.push(Number(m[1]));
  return out;
}

/** 库内相对路径 → 不带扩展名的链接目标（供 `[[…]]` 用） */
export function linkTargetFromPath(vaultPath: string): string {
  const base = vaultPath.split("/").pop() ?? vaultPath;
  return base.replace(/\.md$/i, "");
}
