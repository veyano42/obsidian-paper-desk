/* 对一篇论文的文件级动作：删除（移入设置里的回收目录，默认 Papers/Trash/）。
   库的规则是不直接删文件，统一移进回收目录由用户自己清空。 */

import { Notice, TFile, TFolder, normalizePath } from "obsidian";
import type PaperDeskPlugin from "../plugin.ts";
import { materialFolderFromPdfPath } from "../core/material.ts";
import { logInfo, logWarn } from "../services/log.ts";
import { DEFAULT_SETTINGS } from "../settings.ts";

/** 设置里的回收目录；空值回到默认 */
export function trashFolder(plugin: PaperDeskPlugin): string {
  return normalizePath(plugin.settings.trashFolder?.trim() || DEFAULT_SETTINGS.trashFolder);
}

function stamp(): string {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

/** 目标已存在时加时间戳后缀，不覆盖 */
function freeTarget(plugin: PaperDeskPlugin, folder: string, name: string, ext: string): string {
  const base = normalizePath(`${folder}/${name}${ext}`);
  if (!plugin.app.vault.getAbstractFileByPath(base)) return base;
  return normalizePath(`${folder}/${name} ${stamp()}${ext}`);
}

/**
 * 把笔记与它的资料文件夹一起移进回收目录。
 * 返回真正移动了的路径，供 Notice 汇报。
 */
export async function trashPaper(plugin: PaperDeskPlugin, note: TFile): Promise<string[]> {
  const moved: string[] = [];
  const trash = trashFolder(plugin);
  await plugin.notes.ensureFolder(trash);

  const paper = plugin.notes.paperFromNote(note);
  const folderPath = paper?.pdfPath ? materialFolderFromPdfPath(paper.pdfPath) : null;
  if (folderPath) {
    const folder = plugin.app.vault.getAbstractFileByPath(normalizePath(folderPath));
    if (folder instanceof TFolder) {
      const target = freeTarget(plugin, trash, folder.name, "");
      try {
        await plugin.app.vault.rename(folder, target);
        moved.push(target);
      } catch (e) {
        logWarn("paper-actions", "资料文件夹移动失败", { from: folder.path, to: target, error: String(e) });
        new Notice(`资料文件夹没移动成功：${folder.path}`, 8000);
      }
    }
  }

  const noteTarget = freeTarget(plugin, trash, note.basename, ".md");
  // 走 fileManager：库里其他笔记指向它的链接会跟着更新
  await plugin.app.fileManager.renameFile(note, noteTarget);
  moved.push(noteTarget);
  logInfo("paper-actions", "论文已移入待删除", { note: note.path, moved });
  return moved;
}
