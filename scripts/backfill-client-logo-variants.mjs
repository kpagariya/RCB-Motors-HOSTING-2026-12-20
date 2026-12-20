/* global console, process */
/**
 * Rebuilds every stored client logo in place with the current upload
 * processing (margin trim so the artwork fills its tile, plus the
 * transparent-background "-light.webp" sibling used in light mode).
 * Logos uploaded before those steps existed show as a small mark inside a
 * black rectangle on the clients page; this brings them up to date without
 * changing their URLs.
 *
 * Originals are backed up to the OS temp directory first.
 * Run after building the server:  node scripts/backfill-client-logo-variants.mjs
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { LOGO_UPLOAD_DIR, rebuildStoredLogo } from "../server/dist/lib/uploads.js";

const files = (await fs.readdir(LOGO_UPLOAD_DIR))
  .filter((name) => name.endsWith(".webp") && !name.endsWith("-light.webp"))
  .sort();

if (files.length === 0) {
  console.log("No stored client logos found; nothing to do.");
  process.exit(0);
}

const backupDir = path.join(os.tmpdir(), `rcb-logos-backup-${Date.now()}`);
await fs.mkdir(backupDir, { recursive: true });
for (const name of files) {
  await fs.copyFile(path.join(LOGO_UPLOAD_DIR, name), path.join(backupDir, name));
}
console.log(`Backed up ${files.length} originals to ${backupDir}`);

let lightCount = 0;
for (const name of files) {
  const lightCreated = await rebuildStoredLogo(name);
  if (lightCreated) lightCount += 1;
  console.log(`${name.padEnd(40)} trimmed${lightCreated ? " + light variant" : ""}`);
}
console.log(`\nRebuilt ${files.length} logos (${lightCount} with a new light-mode variant).`);
