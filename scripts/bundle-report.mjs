/* global console, process */
/**
 * Bundle report: lists client/dist assets sorted by gzip size so chunk
 * growth is visible without extra tooling. Run `npm run build` first,
 * then `npm run bundle-report`.
 */
import { gzipSync } from "node:zlib";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const assetsDir = join(process.cwd(), "client", "dist", "assets");

let files;
try {
  files = readdirSync(assetsDir);
} catch {
  console.error(`No build output at ${assetsDir}. Run \`npm run build\` first.`);
  process.exit(1);
}

const rows = files
  .map((name) => {
    const path = join(assetsDir, name);
    if (!statSync(path).isFile()) return null;
    const bytes = readFileSync(path);
    const gzipped = name.endsWith(".js") || name.endsWith(".css") ? gzipSync(bytes).length : bytes.length;
    return { name, raw: bytes.length, gzipped };
  })
  .filter(Boolean)
  .sort((a, b) => b.gzipped - a.gzipped);

const fmt = (n) => `${(n / 1024).toFixed(1)} kB`;
let totalRaw = 0;
let totalGzip = 0;
console.log("file".padEnd(44), "raw".padStart(10), "gzip".padStart(10));
for (const row of rows) {
  totalRaw += row.raw;
  totalGzip += row.gzipped;
  console.log(row.name.padEnd(44), fmt(row.raw).padStart(10), fmt(row.gzipped).padStart(10));
}
console.log("-".repeat(64));
console.log("TOTAL".padEnd(44), fmt(totalRaw).padStart(10), fmt(totalGzip).padStart(10));
console.log(`\nEntrypoint (index.html) loads the react/data/motion vendor chunks plus the`);
console.log(`initial route chunk; every other chunk loads on demand (React.lazy).`);
