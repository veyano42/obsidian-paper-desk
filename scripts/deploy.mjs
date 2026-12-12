import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { strict as assert } from "node:assert";

const local = "deploy.local.json";
const settings = existsSync(local) ? JSON.parse(readFileSync(local, "utf8")) : {};
const vault = process.env.PAPER_DESK_VAULT || settings.vault;
const dirs = process.env.PAPER_DESK_CONFIG_DIRS?.split(",") ?? settings.configDirs ?? [".obsidian"];
if (!vault || !existsSync(vault) || !statSync(vault).isDirectory()) {
  throw new Error("Set PAPER_DESK_VAULT to an existing vault or configure deploy.local.json.");
}
if (!Array.isArray(dirs) || !dirs.length || !dirs.every(d =>
  typeof d === "string" && /^\.obsidian[\w.-]*$/.test(d) && existsSync(join(vault, d))
)) {
  throw new Error("Check the Obsidian configuration directories in your vault.");
}

const files = ["manifest.json", "main.js", "styles.css"];
for (const dir of dirs) {
  const target = join(vault, dir, "plugins", "paper-desk");
  mkdirSync(target, { recursive: true });
  for (const name of files) {
    const dest = join(target, name);
    copyFileSync(name, dest);
    assert.deepEqual(readFileSync(dest), readFileSync(name));
  }
  console.log("Installed Paper Desk in", dir);
}
