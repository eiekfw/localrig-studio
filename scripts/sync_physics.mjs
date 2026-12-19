#!/usr/bin/env node
/**
 * Syncs the zero-dependency @localrig/vram-physics browser modules into both
 * standalone static sites so each Vercel project deploys cleanly on its own origin.
 */
import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const copies = [
  ["packages/vram-physics/index.js", "sites/modelspec-atlas/js/vram-physics.js"],
  ["packages/vram-physics/index.js", "sites/localrig-studio/js/vram-physics.js"],
  ["packages/vram-physics/rig-fit-badge.js", "sites/localrig-studio/js/rig-fit-badge.js"],
];

for (const [srcRel, dstRel] of copies) {
  const src = resolve(root, srcRel);
  const dst = resolve(root, dstRel);
  await mkdir(resolve(dst, ".."), { recursive: true });
  await copyFile(src, dst);
}

// Ensure rig-fit-badge in localrig-studio imports ./vram-physics.js
import { readFile, writeFile } from "node:fs/promises";
const badgeDst = resolve(root, "sites/localrig-studio/js/rig-fit-badge.js");
const badgeSrc = await readFile(badgeDst, "utf8");
await writeFile(badgeDst, badgeSrc.replace('from "./index.js"', 'from "./vram-physics.js"'), "utf8");

console.log("Synced @localrig/vram-physics modules to both sites.");
