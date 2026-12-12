/* 「生成处理指令」的纯逻辑：
   从提示词笔记按二级小节取段 → 替换占位符 → 按勾选的任务、按论文拼成一份给 Claude 的指令。

   提示词笔记由用户维护，小节标题固定（TASKS 里的 section 与 COMMON_SECTIONS），内容随便改。
   占位符用全角尖括号：〈标题〉〈笔记路径〉〈资料目录〉〈PDF路径〉〈正文路径〉〈图表清单〉〈今天〉。 */

export interface TaskSpec {
  id: string;
  label: string;
  /** 提示词笔记里的二级小节标题 */
  section: string;
  /** 默认是否勾选 */
  defaultOn: boolean;
  /** 说明文案（弹窗里显示） */
  hint: string;
}

/** 任务顺序即执行顺序：导入必须最先（它会改名），其余按小节顺序 */
export const TASKS: readonly TaskSpec[] = [
  { id: "import", label: "导入", section: "导入", defaultOn: true, hint: "补元数据与发表信息、写中英摘要、改成正题名" },
  { id: "translate", label: "翻译", section: "翻译", defaultOn: true, hint: "写进 ## 中文译文，对照 PDF 逐图核对并保留章节层级" },
  { id: "explain", label: "讲解", section: "讲解", defaultOn: true, hint: "写进 ## 讲解" },
  { id: "summarize", label: "概括", section: "概括", defaultOn: false, hint: "写进 ## 章节概括" },
  { id: "qa", label: "问答首轮", section: "问答", defaultOn: false, hint: "只发约定，之后你直接提问" },
  { id: "venue", label: "发表信息", section: "发表信息", defaultOn: false, hint: "只给旧笔记补空的 venue / year / doi / source" },
];

/** 每份指令都带的公共小节（存在才带） */
export const COMMON_SECTIONS = {
  general: "总则",
  batch: "批处理规则",
  acceptance: "验收清单",
} as const;

export interface PaperVars {
  title: string;
  notePath: string;
  materialFolder: string;
  pdfPath: string;
  textPath: string;
  figuresPath: string;
}

/** 提示词笔记 → { 小节标题: 正文 }。只认 `## ` 二级标题；frontmatter 与第一个二级标题之前的内容丢弃。 */
export function parsePromptNote(markdown: string): Map<string, string> {
  const out = new Map<string, string>();
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let current: string | null = null;
  let buf: string[] = [];
  let inFence = false;
  const flush = (): void => {
    if (current !== null) out.set(current, buf.join("\n").trim());
  };
  for (const line of lines) {
    if (/^```/.test(line)) inFence = !inFence;
    const m = !inFence ? /^##\s+(.+?)\s*$/.exec(line) : null;
    if (m) {
      flush();
      current = m[1].trim();
      buf = [];
      continue;
    }
    if (current !== null) buf.push(line);
  }
  flush();
  return out;
}

export function fillPlaceholders(text: string, vars: PaperVars, today: string): string {
  return text
    .replace(/〈标题〉/g, vars.title)
    .replace(/〈笔记路径〉/g, vars.notePath)
    .replace(/〈资料目录〉/g, vars.materialFolder)
    .replace(/〈PDF路径〉/g, vars.pdfPath)
    .replace(/〈正文路径〉/g, vars.textPath)
    .replace(/〈图表清单〉/g, vars.figuresPath)
    .replace(/〈今天〉/g, today);
}

export interface AssembleInput {
  sections: Map<string, string>;
  papers: PaperVars[];
  /** 任务 id，顺序无关（按 TASKS 的顺序输出） */
  tasks: string[];
  today: string;
}

export interface AssembleResult {
  text: string;
  /** 提示词笔记里缺的小节（任务小节缺失是错误，公共小节缺失只是少了） */
  missingTaskSections: string[];
  missingCommonSections: string[];
}

/**
 * 拼指令：总则 → 批处理规则（多篇时）→ 每篇一块（标题行 + 各任务小节，占位符已替换）→ 验收清单。
 * 任务小节缺失时该任务整段跳过并记进 missingTaskSections，由调用方决定要不要中止。
 */
export function assembleInstructions(input: AssembleInput): AssembleResult {
  const chosen = TASKS.filter((t) => input.tasks.includes(t.id));
  const missingTaskSections = chosen.filter((t) => !input.sections.has(t.section)).map((t) => t.section);
  const missingCommonSections = Object.values(COMMON_SECTIONS).filter((name) => !input.sections.has(name));

  const parts: string[] = [];
  const general = input.sections.get(COMMON_SECTIONS.general);
  if (general) parts.push(general);
  if (input.papers.length > 1) {
    const batch = input.sections.get(COMMON_SECTIONS.batch);
    if (batch) parts.push(batch);
  }

  const taskNames = chosen.map((t) => t.label).join("、");
  parts.push(
    `本次共 ${input.papers.length} 篇论文，每篇要做的任务按顺序是：${taskNames || "（未选任务）"}。` +
      (input.papers.length > 1 ? "篇与篇之间可以并行，同一篇内按顺序串行。" : "")
  );

  input.papers.forEach((paper, i) => {
    const block: string[] = [`# 论文 ${i + 1}：${paper.title}`];
    block.push(
      [
        `- 笔记：${paper.notePath}`,
        `- 资料目录：${paper.materialFolder}`,
        `- PDF：${paper.pdfPath}`,
        `- 正文：${paper.textPath}`,
        `- 图表清单：${paper.figuresPath}`,
      ].join("\n")
    );
    for (const task of chosen) {
      const body = input.sections.get(task.section);
      if (!body) continue;
      block.push(`## ${task.label}\n\n${fillPlaceholders(body, paper, input.today)}`);
    }
    parts.push(block.join("\n\n"));
  });

  const acceptance = input.sections.get(COMMON_SECTIONS.acceptance);
  if (acceptance) parts.push(`# 验收清单\n\n${acceptance}`);

  return {
    text: parts.join("\n\n---\n\n").trim() + "\n",
    missingTaskSections,
    missingCommonSections,
  };
}
