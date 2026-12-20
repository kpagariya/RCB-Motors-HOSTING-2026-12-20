/* global Buffer, console */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

/**
 * Typographic client wordmarks for the seeded clients.
 *
 * These are neutral name plates set in the site's serif display style — they
 * are NOT official brand logos and do not copy any third-party mark. Every
 * client name is rendered in uppercase with wide tracking in the antique gold
 * tone (#B08A34) that stays legible on both the dark (#111113) and light
 * (#FFFFFF) surfaces.
 *
 * Admins replace any wordmark with the real uploaded logo from
 * Admin → Clients (POST /api/admin/clients/logo-upload).
 *
 * Keep this list in sync with CLIENTS in server/prisma/seed/content.ts.
 * Output: client/public/logos/clients/<slug>.webp
 * Run:    node scripts/generate-client-logos.mjs
 */

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(scriptDir, "../client/public/logos/clients");

const INK = "#B08A34";
const FONT_FAMILY = "Georgia, 'Times New Roman', serif";
const PAD_X = 20;
const PAD_Y = 16;

/** @type {{ slug: string; lines: string[]; size?: number }[]} */
const CLIENTS = [
  { slug: "bmw", lines: ["BMW"] },
  { slug: "mercedes-benz", lines: ["Mercedes", "Benz"] },
  { slug: "audi", lines: ["Audi"] },
  { slug: "range-rover", lines: ["Range", "Rover"] },
  { slug: "kotak-mahindra-bank", lines: ["Kotak Mahindra", "Bank"] },
  { slug: "hsbc", lines: ["HSBC"] },
  { slug: "bank-of-america", lines: ["Bank of", "America"] },
  { slug: "the-collective-studio", lines: ["The Collective", "Studio"] },
  { slug: "yash-raj-films", lines: ["Yash Raj", "Films"] },
  { slug: "icici-bank", lines: ["ICICI Bank"] },
  { slug: "hdfc-bank", lines: ["HDFC Bank"] },
  { slug: "bajaj-finance", lines: ["Bajaj", "Finance"] },
  {
    slug: "motilal-oswal-financial-services",
    lines: ["Motilal Oswal", "Financial Services"],
    size: 104
  },
  { slug: "nippon-india", lines: ["Nippon India"] }
];

const CANVAS_W = 2600;
const LINE_HEIGHT = 1.12;

function buildSvg(lines, size) {
  const tracking = (size * 0.1).toFixed(1);
  const upper = lines.map((line) => line.toUpperCase());
  const lineH = size * LINE_HEIGHT;
  const canvasH = Math.ceil(lineH * upper.length + size * 1.6);
  const firstBaseline = size * 1.15;
  const text = upper
    .map((line, index) => {
      const y = (firstBaseline + index * lineH).toFixed(1);
      return `<text x="${CANVAS_W / 2}" y="${y}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${size}" font-weight="400" letter-spacing="${tracking}" fill="${INK}">${line}</text>`;
    })
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${canvasH}" viewBox="0 0 ${CANVAS_W} ${canvasH}">
  ${text}
</svg>`;
}

await fs.mkdir(outDir, { recursive: true });

for (const client of CLIENTS) {
  const size = client.size ?? (client.lines.length > 1 ? 112 : 128);
  const svg = buildSvg(client.lines, size);
  const trimmed = await sharp(Buffer.from(svg)).trim({ threshold: 1 }).png().toBuffer();
  const output = path.join(outDir, `${client.slug}.webp`);
  const info = await sharp(trimmed)
    .extend({
      top: PAD_Y,
      bottom: PAD_Y,
      left: PAD_X,
      right: PAD_X,
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .webp({ quality: 94, alphaQuality: 100, effort: 6 })
    .toFile(output);
  console.log(`${client.slug.padEnd(36)} ${info.width}x${info.height}  ${info.size} bytes`);
}

console.log(`\nGenerated ${CLIENTS.length} client wordmarks in ${outDir}`);
