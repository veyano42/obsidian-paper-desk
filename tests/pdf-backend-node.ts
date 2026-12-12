/* node 侧的 PdfBackend 实现：pdfjs-dist legacy + @napi-rs/canvas。
   仅供测试与 harness 使用，**不会**被 esbuild 打进 main.js（src/ 里没有任何文件引用它）。
   运行时用的是 Obsidian 内置的 pdf.js（src/services/pdf.ts 的 obsidianBackend）。 */

import { fileURLToPath } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import type { CanvasSurface, PdfBackend, PdfJsLike } from "../src/services/pdf.ts";

let cached: Promise<PdfBackend> | null = null;

export function nodePdfBackend(): Promise<PdfBackend> {
  cached =
    cached ??
    (async (): Promise<PdfBackend> => {
      const mod = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfJsLike & {
        GlobalWorkerOptions: { workerSrc: string };
      };
      mod.GlobalWorkerOptions.workerSrc = import.meta.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs");
      const assets = fileURLToPath(new URL("../node_modules/pdfjs-dist/", import.meta.url));
      return {
        lib: mod,
        // 浏览器里 Obsidian 自己会带这些资源；node 下必须显式指路，否则字体退化、公式变形
        documentParams: {
          cMapUrl: assets + "cmaps/",
          cMapPacked: true,
          standardFontDataUrl: assets + "standard_fonts/",
          wasmUrl: assets + "wasm/",
        },
        createCanvas(width: number, height: number): CanvasSurface {
          const canvas = createCanvas(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
          const context = canvas.getContext("2d");
          return {
            context,
            async toPngBytes(): Promise<ArrayBuffer> {
              const buf = await canvas.encode("png");
              return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
            },
          };
        },
      };
    })();
  return cached;
}

/** pdfjs-dist 的版本号，报告里要写清楚跟 Obsidian 内置版本的差距。 */
export async function nodePdfJsVersion(): Promise<string> {
  const backend = await nodePdfBackend();
  return backend.lib.version ?? "unknown";
}
