import { addIcon } from "obsidian";

const ACC_LINE = 'style="stroke:var(--color-accent)"';
const DESK = '<path d="M2.5 21h19"/>';

const GLYPHS: Record<string, string> = {
  /* paper-desk「打开论文管理」：一叠论文，正文行上色 */
  "papers": `<path d="M5.5 14V5a2 2 0 0 1 2-2h6.5"/><rect x="9" y="6" width="10" height="11" rx="2"/><path d="M12 10h4M12 13.2h2.5" ${ACC_LINE}/>`,
};

export const deskId = (name: string): string => "desk-" + name;

/* addIcon 的画布是 100×100（<svg> 上只有 viewBox），整组放大 100/24；描边属性写在这层 g 上 */
let registered = false;
export const registerDeskIcons = (): void => {
  if (registered) return;
  registered = true;
  for (const [name, body] of Object.entries(GLYPHS)) {
    addIcon(deskId(name), `<g transform="scale(${(100 / 24).toFixed(4)})" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}${DESK}</g>`);
  }
};
