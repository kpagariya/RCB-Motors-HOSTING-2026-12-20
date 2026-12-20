/* global Buffer, console */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

/**
 * RCB Motors brand assets.
 *
 * Every asset is derived directly from the two supplied logo files in
 * server/scripts/brand-source/ — the artwork is never redrawn or restyled:
 *   logo-on-dark-source.png   white + gold lockup on black
 *   logo-on-light-source.png  black lockup on white
 *
 * Outputs (in client/public/):
 *   brand/logo-on-dark.png    exact lockup, transparent background (dark surfaces)
 *   brand/logo-on-light.png   exact lockup, transparent background (light surfaces)
 *   brand/og-brand.png        1200x630 social-share image on #0A0A0B
 *   favicon.ico, favicon-16x16.png, favicon-32x32.png, apple-touch-icon.png,
 *   android-chrome-512x512.png — the full dark lockup on the brand dark ground.
 */

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(scriptDir, "../../client/public");
const brandDir = path.join(publicDir, "brand");
const sourceDir = path.join(scriptDir, "brand-source");
await fs.mkdir(brandDir, { recursive: true });

const INK = "#0A0A0B";
const LOGO_WIDTH = 1500;
const CROP_MARGIN = 2;
const EDGE_FLOOR = 8;
const EDGE_CEIL = 24;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

async function loadSource(file) {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Bounding box of pixels that differ noticeably from the corner background. */
function contentBox(src, threshold = 8) {
  const { data, width, height } = src;
  const bg = [data[0], data[1], data[2]];
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 3;
      const diff = Math.max(
        Math.abs(data[i] - bg[0]),
        Math.abs(data[i + 1] - bg[1]),
        Math.abs(data[i + 2] - bg[2])
      );
      if (diff > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, x1, y1 };
}

function cropToRgba(src, box, mode) {
  const width = box.x1 - box.x0 + 1;
  const height = box.y1 - box.y0 + 1;
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const si = ((y + box.y0) * src.width + (x + box.x0)) * 3;
      const r = src.data[si];
      const g = src.data[si + 1];
      const b = src.data[si + 2];
      const di = (y * width + x) * 4;
      if (mode === "dark") {
        // White/gold artwork on black: keep the supplied colours untouched and
        // only ramp the alpha across the anti-aliased edge.
        const maxC = Math.max(r, g, b);
        const alpha = clamp((maxC - EDGE_FLOOR) / (EDGE_CEIL - EDGE_FLOOR), 0, 1);
        out[di] = r;
        out[di + 1] = g;
        out[di + 2] = b;
        out[di + 3] = Math.round(alpha * 255);
      } else {
        // Black artwork on white: convert the neutral grey edge values to
        // straight black alpha so it sits cleanly on any light surface.
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const alpha = clamp((246 - lum) / 246, 0, 1);
        out[di] = 0;
        out[di + 1] = 0;
        out[di + 2] = 0;
        out[di + 3] = Math.round(alpha * 255);
      }
    }
  }
  return { data: out, width, height };
}

async function writeLogo(rgba, file) {
  await sharp(rgba.data, {
    raw: { width: rgba.width, height: rgba.height, channels: 4 }
  })
    .resize({ width: LOGO_WIDTH, kernel: "lanczos3" })
    .png({ compressionLevel: 9 })
    .toFile(file);
}

const darkSrc = await loadSource(path.join(sourceDir, "logo-on-dark-source.png"));
const lightSrc = await loadSource(path.join(sourceDir, "logo-on-light-source.png"));
const darkBox = contentBox(darkSrc);
const lightBox = contentBox(lightSrc);

// Both theme variants share one crop box so they keep identical dimensions.
const cropBox = {
  x0: Math.max(0, Math.min(darkBox.x0, lightBox.x0) - CROP_MARGIN),
  y0: Math.max(0, Math.min(darkBox.y0, lightBox.y0) - CROP_MARGIN),
  x1: Math.min(
    darkSrc.width - 1,
    lightSrc.width - 1,
    Math.max(darkBox.x1, lightBox.x1) + CROP_MARGIN
  ),
  y1: Math.min(
    darkSrc.height - 1,
    lightSrc.height - 1,
    Math.max(darkBox.y1, lightBox.y1) + CROP_MARGIN
  )
};

const darkLogo = path.join(brandDir, "logo-on-dark.png");
const lightLogo = path.join(brandDir, "logo-on-light.png");
await writeLogo(cropToRgba(darkSrc, cropBox, "dark"), darkLogo);
await writeLogo(cropToRgba(lightSrc, cropBox, "light"), lightLogo);
const logoMeta = await sharp(darkLogo).metadata();

// Social-share image: the exact dark lockup centred on the brand dark ground.
const ogLogo = await sharp(darkLogo).resize({ width: 780 }).png().toBuffer();
const ogMeta = await sharp(ogLogo).metadata();
await sharp({ create: { width: 1200, height: 630, channels: 4, background: INK } })
  .composite([
    {
      input: ogLogo,
      left: Math.round((1200 - ogMeta.width) / 2),
      top: Math.round((630 - ogMeta.height) / 2)
    }
  ])
  .png({ compressionLevel: 9 })
  .toFile(path.join(brandDir, "og-brand.png"));

// Favicons / app icons: the full dark lockup centred on the brand dark ground,
// so the icon carries the exact logo artwork supplied for dark surfaces.
const iconWidth = 464;
const iconPng = await sharp(darkLogo)
  .resize({ width: iconWidth, kernel: "lanczos3" })
  .png()
  .toBuffer();
const iconMeta = await sharp(iconPng).metadata();
const iconPlacement = {
  input: iconPng,
  left: Math.round((512 - iconMeta.width) / 2),
  top: Math.round((512 - iconMeta.height) / 2)
};
const markRounded = await sharp(
  Buffer.from(
    `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="512" height="512" rx="96" fill="${INK}"/></svg>`
  )
)
  .composite([iconPlacement])
  .png()
  .toBuffer();
const markFullBleed = await sharp(
  Buffer.from(
    `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="512" height="512" fill="${INK}"/></svg>`
  )
)
  .composite([iconPlacement])
  .png()
  .toBuffer();

const png512 = path.join(publicDir, "android-chrome-512x512.png");
await fs.writeFile(png512, markRounded);
await sharp(markFullBleed).resize(180, 180).png().toFile(path.join(publicDir, "apple-touch-icon.png"));
await sharp(markRounded).resize(32, 32).png().toFile(path.join(publicDir, "favicon-32x32.png"));
await sharp(markRounded).resize(16, 16).png().toFile(path.join(publicDir, "favicon-16x16.png"));

const sizes = [16, 32, 48];
const pngs = [];
for (const size of sizes) {
  pngs.push(await sharp(markRounded).resize(size, size).png().toBuffer());
}

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
const entries = Buffer.alloc(16 * sizes.length);
let offset = 6 + entries.length;
for (let i = 0; i < sizes.length; i += 1) {
  const entryOffset = i * 16;
  entries.writeUInt8(sizes[i] === 256 ? 0 : sizes[i], entryOffset);
  entries.writeUInt8(sizes[i] === 256 ? 0 : sizes[i], entryOffset + 1);
  entries.writeUInt8(0, entryOffset + 2);
  entries.writeUInt8(0, entryOffset + 3);
  entries.writeUInt16LE(1, entryOffset + 4);
  entries.writeUInt16LE(32, entryOffset + 6);
  entries.writeUInt32LE(pngs[i].length, entryOffset + 8);
  entries.writeUInt32LE(offset, entryOffset + 12);
  offset += pngs[i].length;
}
await fs.writeFile(
  path.join(publicDir, "favicon.ico"),
  Buffer.concat([header, entries, ...pngs])
);

const manifest = {
  name: "RCB Motors — Curated Luxury Automobiles",
  short_name: "RCB Motors",
  icons: [
    { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    { src: "/favicon-32x32.png", sizes: "32x32", type: "image/png" }
  ],
  theme_color: "#0A0A0B",
  background_color: "#0A0A0B",
  display: "standalone"
};
await fs.writeFile(
  path.join(publicDir, "site.webmanifest"),
  JSON.stringify(manifest, null, 2)
);

// Remove legacy redrawn compact lockups so every surface uses the exact logo.
await fs.rm(path.join(brandDir, "logo-on-dark-compact.png"), { force: true });
await fs.rm(path.join(brandDir, "logo-on-light-compact.png"), { force: true });
await fs.rm(path.join(publicDir, "favicon.svg"), { force: true });

console.log("Brand assets written to", publicDir);
console.log(`Logo size: ${logoMeta.width}x${logoMeta.height}`);
