import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { UPLOADS_DIR } from "../../src/env.js";

const VIEWS = [
  "Front three-quarter",
  "Rear three-quarter",
  "Cabin",
  "Dashboard",
  "Engine bay",
  "Boot"
] as const;

export interface GeneratedImage {
  url: string;
  thumbnailUrl: string;
  alt: string;
  order: number;
  isCover: boolean;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapText(value: string, maxChars: number, maxLines = 3): string[] {
  const words = value.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function carPlaceholderSvg(car: {
  title: string;
  stockId: string;
  slug: string;
  kmsDriven: number;
  view: string;
  index: number;
}): string {
  const lines = wrapText(car.title, 32);
  const titleSize = lines.length > 1 ? 54 : 62;
  const startY = 390 - (lines.length - 1) * 34;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#151517"/>
        <stop offset="0.55" stop-color="#0d0d0f"/>
        <stop offset="1" stop-color="#08080a"/>
      </linearGradient>
      <radialGradient id="glow" cx="78%" cy="12%" r="65%">
        <stop offset="0" stop-color="#D4A93C" stop-opacity="0.22"/>
        <stop offset="0.55" stop-color="#D4A93C" stop-opacity="0.04"/>
        <stop offset="1" stop-color="#D4A93C" stop-opacity="0"/>
      </radialGradient>
      <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
        <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#ffffff" stroke-opacity="0.028" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="1200" height="800" fill="url(#bg)"/>
    <rect width="1200" height="800" fill="url(#glow)"/>
    <rect width="1200" height="800" fill="url(#grid)"/>
    <circle cx="1080" cy="70" r="330" fill="none" stroke="#D4A93C" stroke-opacity="0.14"/>
    <circle cx="1080" cy="70" r="230" fill="none" stroke="#D4A93C" stroke-opacity="0.1"/>
    <circle cx="1080" cy="70" r="130" fill="none" stroke="#D4A93C" stroke-opacity="0.07"/>
    <text x="72" y="82" font-family="Arial, Helvetica, sans-serif" font-size="15" letter-spacing="7" fill="#D4A93C">RCB MOTORS</text>
    <text x="72" y="112" font-family="Arial, Helvetica, sans-serif" font-size="11" letter-spacing="4" fill="#8f897d">PRE-OWNED LUXURY</text>
    <text x="1128" y="82" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="14" letter-spacing="3" fill="#8f897d">${escapeXml(car.stockId)}</text>
    <line x1="72" y1="140" x2="1128" y2="140" stroke="#ffffff" stroke-opacity="0.1"/>
    <text x="72" y="${startY - 64}" font-family="Arial, Helvetica, sans-serif" font-size="13" letter-spacing="4" fill="#D4A93C">${escapeXml(car.view.toUpperCase())}</text>
    ${lines
      .map(
        (line, i) =>
          `<text x="72" y="${startY + i * (titleSize + 8)}" font-family="Georgia, 'Times New Roman', serif" font-size="${titleSize}" fill="#F3F0E9">${escapeXml(line)}</text>`
      )
      .join("\n    ")}
    <line x1="72" y1="480" x2="182" y2="480" stroke="#D4A93C" stroke-opacity="0.75" stroke-width="2"/>
    <text x="72" y="526" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#a8a296">${car.kmsDriven.toLocaleString("en-IN")} km · documented service history</text>
    <g>
      <rect x="72" y="672" width="248" height="46" rx="23" fill="#D4A93C" fill-opacity="0.12" stroke="#D4A93C" stroke-opacity="0.5"/>
      <text x="196" y="701" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" letter-spacing="3" fill="#D4A93C">PLACEHOLDER IMAGE</text>
    </g>
    <text x="72" y="756" font-family="Arial, Helvetica, sans-serif" font-size="13" fill="#6f6a60">Representative visual — not the actual vehicle. Replace with studio photography.</text>
    <text x="1128" y="756" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="13" fill="#6f6a60">${String(car.index + 1).padStart(2, "0")} / ${escapeXml(car.slug)}</text>
  </svg>`;
}

export async function prepareUploadDirectories(): Promise<void> {
  for (const folder of ["cars", "cars/thumbs", "banners", "blog"]) {
    await rm(path.join(UPLOADS_DIR, folder), { recursive: true, force: true });
    await mkdir(path.join(UPLOADS_DIR, folder), { recursive: true });
  }
}

/* ------------------------------------------------------------------ */
/* Studio artwork: each car gets an illustration in its own colour and  */
/* body shape (front three-quarter = side profile, rear = mirrored),    */
/* so collection cards and the detail gallery show the right car,       */
/* named, instead of a generic placeholder card.                        */
/* ------------------------------------------------------------------ */

const WHEEL_REAR_X = 300;
const WHEEL_FRONT_X = 900;
const WHEEL_CY = 560;

function shadeHex(hex: string, percent: number): string {
  const n = parseInt(hex.slice(1), 16);
  const t = percent < 0 ? 0 : 255;
  const p = Math.abs(percent) / 100;
  const r = Math.round(((n >> 16) & 255) * (1 - p) + t * p);
  const g = Math.round(((n >> 8) & 255) * (1 - p) + t * p);
  const b = Math.round((n & 255) * (1 - p) + t * p);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

const COLOUR_HEX: Record<string, string> = {
  "obsidian black": "#17181b",
  "santorini black": "#111216",
  "carbon black": "#15171d",
  "mythos black": "#141518",
  "phytonic blue": "#20518f",
  "navarra blue": "#1d3f63",
  "sapphire blue": "#1c4fa0",
  "gt silver metallic": "#b9bcbe",
  "crystal white": "#eae8e3",
  "british racing green": "#14532d",
  "sonic titanium": "#9aa0a3",
  "race red": "#c1121f",
  "san francisco red": "#a31621",
  "sizzling red": "#c8102e",
  "tango red": "#cf2233",
  "silver metallic": "#b5b8ba",
  "splendid silver": "#bec2c4",
  "pewter olive": "#6d7263",
  "empowered oxide": "#27727c"
};

const COLOUR_KEYWORDS: Array<[string, string]> = [
  ["black", "#17181b"],
  ["white", "#e9e7e1"],
  ["silver", "#b7bbbe"],
  ["blue", "#20518f"],
  ["red", "#bf1220"],
  ["green", "#175c36"],
  ["olive", "#6d7263"],
  ["grey", "#8b9094"],
  ["gray", "#8b9094"]
];

export function colourHex(colour: string): string {
  const key = colour.trim().toLowerCase();
  if (COLOUR_HEX[key]) return COLOUR_HEX[key];
  for (const [word, hex] of COLOUR_KEYWORDS) if (key.includes(word)) return hex;
  return "#7d838a";
}

interface Silhouette {
  body: string;
  glass: string;
  mirror: [number, number];
  doors: number[];
  extra?: string;
}

const ARCHES = `L964,548 A64,64 0 0 0 836,548 L364,548 A64,64 0 0 0 236,548 Z`;

const SILHOUETTES: Record<string, Silhouette> = {
  SUV: {
    body: `M198,548 L196,452 Q196,418 228,408 L292,396 Q318,312 372,300 L628,296 Q706,298 772,340 L884,374 Q978,388 1006,424 Q1022,448 1020,492 L1016,548 ${ARCHES}`,
    glass: "M330,392 Q352,322 396,314 L616,312 Q684,314 744,350 L806,380 Z",
    mirror: [782, 362],
    doors: [520, 668],
    extra: `<path d="M404,290 L622,286" stroke="rgba(0,0,0,0.35)" stroke-width="5" stroke-linecap="round"/><rect x="380" y="530" width="440" height="10" rx="5" fill="#0c0d0f" opacity="0.55"/>`
  },
  SEDAN: {
    body: `M198,548 L200,470 Q200,440 232,430 L320,418 Q352,340 420,328 L600,326 Q680,330 730,372 L820,398 Q950,408 1004,436 Q1024,456 1020,500 L1016,548 ${ARCHES}`,
    glass: "M356,410 Q384,348 436,340 L592,338 Q654,342 700,380 L748,406 Z",
    mirror: [742, 392],
    doors: [516, 656]
  },
  COUPE: {
    body: `M198,548 L196,462 Q198,430 240,420 L330,408 Q360,350 440,338 L600,334 Q690,338 760,388 L860,408 Q970,414 1008,444 Q1024,466 1018,505 L1014,548 ${ARCHES}`,
    glass: "M372,400 Q402,354 452,348 L596,346 Q662,350 714,392 L756,404 Z",
    mirror: [752, 390],
    doors: [540, 668],
    extra: `<path d="M208,414 Q256,400 304,406 L302,420 Q254,426 212,426 Z" fill="rgba(0,0,0,0.35)"/>`
  },
  CONVERTIBLE: {
    body: `M198,548 L198,470 Q200,440 236,432 L340,424 Q364,406 424,402 L640,400 Q704,402 764,414 Q940,420 1002,446 Q1024,466 1018,505 L1014,548 ${ARCHES}`,
    glass: "M650,402 L716,342 L748,346 L714,404 Z",
    mirror: [742, 388],
    doors: [540, 672],
    extra: `<path d="M452,408 Q560,392 648,402 L648,422 L452,422 Z" fill="#161312"/><rect x="488" y="380" width="34" height="36" rx="11" fill="#3d2c1e"/><rect x="562" y="380" width="34" height="36" rx="11" fill="#3d2c1e"/>`
  },
  HATCHBACK: {
    body: `M210,548 L206,448 Q206,414 240,404 L330,392 Q356,322 420,312 L640,310 Q720,314 800,356 L900,382 Q990,396 1012,432 Q1024,456 1018,500 L1014,548 ${ARCHES}`,
    glass: "M360,384 Q384,330 432,324 L632,322 Q700,326 756,362 L812,382 Z",
    mirror: [806, 368],
    doors: [528, 664],
    extra: `<path d="M228,398 Q282,386 324,392 L322,404 Q272,410 232,410 Z" fill="rgba(0,0,0,0.3)"/>`
  },
  MUV: {
    body: `M198,548 L194,430 Q194,398 228,388 L330,376 Q350,296 410,288 L820,286 Q890,290 930,340 L980,388 Q1012,400 1018,440 L1016,548 ${ARCHES}`,
    glass: "M368,366 Q386,306 430,300 L812,298 Q866,302 900,344 L930,372 Z",
    mirror: [868, 348],
    doors: [470, 560, 700],
    extra: `<rect x="380" y="530" width="440" height="10" rx="5" fill="#0c0d0f" opacity="0.55"/>`
  },
  PICKUP: {
    body: `M198,548 L196,420 Q198,402 220,398 L520,392 Q540,392 548,380 L560,330 Q566,302 600,298 L760,296 Q820,300 870,340 L950,378 Q1010,392 1020,432 Q1026,460 1018,500 L1014,548 ${ARCHES}`,
    glass: "M578,378 Q588,318 616,312 L752,310 Q800,314 838,348 L872,376 Z",
    mirror: [862, 356],
    doors: [640, 756],
    extra: `<path d="M224,402 L512,396 L512,438 L224,446 Z" fill="#0c0d0f" opacity="0.85"/><rect x="380" y="530" width="440" height="10" rx="5" fill="#0c0d0f" opacity="0.55"/>`
  }
};

function silhouetteFor(bodyType: string): Silhouette {
  const t = bodyType.toUpperCase();
  if (t.includes("MUV") || t.includes("VAN")) return SILHOUETTES.MUV;
  if (t.includes("PICK")) return SILHOUETTES.PICKUP;
  if (t.includes("CONVERT") || t.includes("ROADSTER")) return SILHOUETTES.CONVERTIBLE;
  if (t.includes("HATCH")) return SILHOUETTES.HATCHBACK;
  if (t.includes("COUPE") || t.includes("SPORT")) return SILHOUETTES.COUPE;
  if (t.includes("SUV") || t.includes("CROSS")) return SILHOUETTES.SUV;
  return SILHOUETTES.SEDAN;
}

function wheelGroup(cx: number): string {
  const spokes = Array.from({ length: 5 }, (_, i) => {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    const x2 = (cx + 24 * Math.cos(a)).toFixed(1);
    const y2 = (WHEEL_CY + 24 * Math.sin(a)).toFixed(1);
    return `<line x1="${cx}" y1="${WHEEL_CY}" x2="${x2}" y2="${y2}" stroke="#c9ced6" stroke-width="6" stroke-linecap="round"/>`;
  }).join("\n      ");
  return `<circle cx="${cx}" cy="${WHEEL_CY}" r="54" fill="#0a0a0c" stroke="#23262c" stroke-width="2"/>
      <circle cx="${cx}" cy="${WHEEL_CY}" r="30" fill="#2e3238"/>
      ${spokes}
      <circle cx="${cx}" cy="${WHEEL_CY}" r="8" fill="#9aa1a9"/>
      <path d="M ${cx - 38} ${WHEEL_CY - 30} A 48 48 0 0 1 ${cx + 38} ${WHEEL_CY - 30}" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="5" stroke-linecap="round"/>`;
}

export interface CarArtworkInput {
  title: string;
  stockId: string;
  slug: string;
  kmsDriven: number;
  bodyType: string;
  colour: string;
}

export function carArtworkSvg(car: CarArtworkInput, view: string, rear: boolean, fleetIndex: number): string {
  const paint = colourHex(car.colour);
  const light = rear ? "#e5484d" : "#f6ecd2";
  const tail = rear ? "#f6ecd2" : "#e5484d";
  const sil = silhouetteFor(car.bodyType);
  const lines = wrapText(car.title, 22, 2);
  const doors = sil.doors
    .map(
      (x) =>
        `<path d="M${x},408 L${x - 6},532" stroke="rgba(0,0,0,0.28)" stroke-width="2.5" fill="none"/><rect x="${x + 10}" y="426" width="22" height="5" rx="2.5" fill="rgba(0,0,0,0.35)"/>`
    )
    .join("\n      ");

  const carGroup = `
    <ellipse cx="600" cy="616" rx="450" ry="16" fill="#000000" opacity="0.5"/>
    <path d="${sil.body}" fill="url(#paint)"/>
    ${sil.extra ?? ""}
    <path d="${sil.glass}" fill="#0d141d"/>
    <path d="${sil.glass}" fill="url(#glassSheen)"/>
    ${doors}
    <rect x="364" y="528" width="472" height="12" rx="6" fill="#000000" opacity="0.22"/>
    <circle cx="${WHEEL_REAR_X}" cy="${WHEEL_CY}" r="62" fill="#08080a"/>
    <circle cx="${WHEEL_FRONT_X}" cy="${WHEEL_CY}" r="62" fill="#08080a"/>
    <path d="M976,442 Q1004,446 1012,458 Q1002,468 974,464 Q966,452 976,442 Z" fill="${light}"/>
    <rect x="198" y="438" width="28" height="13" rx="5" fill="${tail}"/>
    <path d="M998,476 L1014,478 L1012,516 L994,512 Q990,494 998,476 Z" fill="#0b0b0d" opacity="0.5"/>
    <ellipse cx="${sil.mirror[0]}" cy="${sil.mirror[1]}" rx="11" ry="6" fill="${paint}" stroke="rgba(0,0,0,0.35)"/>
    ${wheelGroup(WHEEL_REAR_X)}
    ${wheelGroup(WHEEL_FRONT_X)}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#151517"/>
        <stop offset="0.55" stop-color="#0d0d0f"/>
        <stop offset="1" stop-color="#08080a"/>
      </linearGradient>
      <radialGradient id="glow" cx="78%" cy="12%" r="65%">
        <stop offset="0" stop-color="#B8860B" stop-opacity="0.20"/>
        <stop offset="0.55" stop-color="#B8860B" stop-opacity="0.04"/>
        <stop offset="1" stop-color="#B8860B" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="paint" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${shadeHex(paint, 26)}"/>
        <stop offset="0.55" stop-color="${paint}"/>
        <stop offset="1" stop-color="${shadeHex(paint, -24)}"/>
      </linearGradient>
      <linearGradient id="glassSheen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.20"/>
        <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.02"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
      <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
        <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#ffffff" stroke-opacity="0.028" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="1200" height="800" fill="url(#bg)"/>
    <rect width="1200" height="800" fill="url(#glow)"/>
    <rect width="1200" height="800" fill="url(#grid)"/>
    <circle cx="1080" cy="70" r="330" fill="none" stroke="#B8860B" stroke-opacity="0.14"/>
    <circle cx="1080" cy="70" r="230" fill="none" stroke="#B8860B" stroke-opacity="0.1"/>
    <text x="72" y="82" font-family="Arial, Helvetica, sans-serif" font-size="15" letter-spacing="7" fill="#B8860B">RCB MOTORS</text>
    <text x="72" y="112" font-family="Arial, Helvetica, sans-serif" font-size="11" letter-spacing="4" fill="#8f897d">PRE-OWNED LUXURY</text>
    <text x="1128" y="82" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="14" letter-spacing="3" fill="#8f897d">${escapeXml(car.stockId)}</text>
    <line x1="72" y1="140" x2="1128" y2="140" stroke="#ffffff" stroke-opacity="0.1"/>
    <text x="72" y="196" font-family="Arial, Helvetica, sans-serif" font-size="13" letter-spacing="4" fill="#B8860B">${escapeXml(view.toUpperCase())}</text>
    ${lines
      .map(
        (line, i) =>
          `<text x="72" y="${248 + i * 52}" font-family="Georgia, 'Times New Roman', serif" font-size="44" fill="#F3F0E9">${escapeXml(line)}</text>`
      )
      .join("\n    ")}
    <g ${rear ? 'transform="translate(1200 0) scale(-1 1)"' : ""}>
      ${carGroup}
    </g>
    <text x="72" y="700" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#a8a296">${car.kmsDriven.toLocaleString("en-IN")} km · ${escapeXml(car.colour)} · documented service history</text>
    <g>
      <rect x="72" y="722" width="330" height="40" rx="20" fill="#B8860B" fill-opacity="0.12" stroke="#B8860B" stroke-opacity="0.5"/>
      <text x="237" y="748" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" letter-spacing="3" fill="#B8860B">STUDIO ILLUSTRATION</text>
    </g>
    <text x="1128" y="748" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="13" fill="#6f6a60">${String(fleetIndex + 1).padStart(2, "0")} / ${escapeXml(car.slug)}</text>
  </svg>`;
}

export async function generateCarImages(
  car: {
    title: string;
    stockId: string;
    slug: string;
    kmsDriven: number;
    bodyType: string;
    colour: string;
  },
  index: number
): Promise<GeneratedImage[]> {
  const count = 4 + (index % 3);
  const images: GeneratedImage[] = [];

  for (let imageIndex = 0; imageIndex < count; imageIndex += 1) {
    const view = VIEWS[imageIndex] ?? `Detail ${imageIndex + 1}`;
    const fileName = `${car.slug}-${String(imageIndex + 1).padStart(2, "0")}.webp`;
    const isArtwork = imageIndex <= 1;
    const svg = isArtwork
      ? carArtworkSvg(car, view, imageIndex === 1, index)
      : carPlaceholderSvg({
          title: car.title,
          stockId: car.stockId,
          slug: car.slug,
          kmsDriven: car.kmsDriven,
          view,
          index
        });
    const buffer = Buffer.from(svg);
    const mainPath = path.join(UPLOADS_DIR, "cars", fileName);
    const thumbPath = path.join(UPLOADS_DIR, "cars", "thumbs", fileName);

    await Promise.all([
      sharp(buffer).webp({ quality: 82 }).toFile(mainPath),
      sharp(buffer).resize(480, 320, { fit: "cover" }).webp({ quality: 74 }).toFile(thumbPath)
    ]);

    images.push({
      url: `/uploads/cars/${fileName}`,
      thumbnailUrl: `/uploads/cars/thumbs/${fileName}`,
      alt: isArtwork
        ? `${car.title} — ${view} studio illustration`
        : `${car.title} — ${view} (placeholder image)`,
      order: imageIndex,
      isCover: imageIndex === 0
    });
  }

  return images;
}

interface EditorialImageOptions {
  key: string;
  title: string;
  label: string;
  kicker: string;
  folder: "banners" | "blog";
  width: number;
  height: number;
}

export async function generateEditorialImage(options: EditorialImageOptions): Promise<string> {
  const { width, height } = options;
  const lines = wrapText(options.title, width > 1600 ? 32 : 28, 3);
  const titleSize = Math.round(width / 15);
  const startY = Math.round(height * 0.56) - (lines.length - 1) * Math.round(titleSize * 0.62);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#161618"/>
        <stop offset="0.5" stop-color="#0d0d0f"/>
        <stop offset="1" stop-color="#08080a"/>
      </linearGradient>
      <radialGradient id="glow" cx="82%" cy="20%" r="70%">
        <stop offset="0" stop-color="#D4A93C" stop-opacity="0.3"/>
        <stop offset="1" stop-color="#D4A93C" stop-opacity="0"/>
      </radialGradient>
      <pattern id="grid" width="${Math.round(width / 24)}" height="${Math.round(width / 24)}" patternUnits="userSpaceOnUse">
        <path d="M ${Math.round(width / 24)} 0 L 0 0 0 ${Math.round(width / 24)}" fill="none" stroke="#ffffff" stroke-opacity="0.03" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#bg)"/>
    <rect width="${width}" height="${height}" fill="url(#glow)"/>
    <rect width="${width}" height="${height}" fill="url(#grid)"/>
    <circle cx="${width - 80}" cy="40" r="${height * 0.58}" fill="none" stroke="#D4A93C" stroke-opacity="0.16"/>
    <circle cx="${width - 80}" cy="40" r="${height * 0.4}" fill="none" stroke="#D4A93C" stroke-opacity="0.1"/>
    <text x="72" y="${Math.round(height * 0.12)}" font-family="Arial, Helvetica, sans-serif" font-size="15" letter-spacing="7" fill="#D4A93C">RCB MOTORS</text>
    <text x="72" y="${Math.round(height * 0.12) + 30}" font-family="Arial, Helvetica, sans-serif" font-size="11" letter-spacing="4" fill="#8f897d">${escapeXml(options.kicker.toUpperCase())}</text>
    <line x1="72" y1="${Math.round(height * 0.2)}" x2="${width - 72}" y2="${Math.round(height * 0.2)}" stroke="#ffffff" stroke-opacity="0.1"/>
    ${lines
      .map(
        (line, i) =>
          `<text x="72" y="${startY + i * Math.round(titleSize * 0.78)}" font-family="Georgia, 'Times New Roman', serif" font-size="${titleSize}" fill="#F3F0E9">${escapeXml(line)}</text>`
      )
      .join("\n    ")}
    <g>
      <rect x="72" y="${height - 128}" width="286" height="46" rx="23" fill="#D4A93C" fill-opacity="0.12" stroke="#D4A93C" stroke-opacity="0.5"/>
      <text x="215" y="${height - 99}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" letter-spacing="3" fill="#D4A93C">${escapeXml(options.label.toUpperCase())}</text>
    </g>
    <text x="${width - 72}" y="${height - 88}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="13" fill="#6f6a60">Replace with final photography</text>
  </svg>`;

  const fileName = `${options.key}.webp`;
  await sharp(Buffer.from(svg))
    .webp({ quality: 82 })
    .toFile(path.join(UPLOADS_DIR, options.folder, fileName));

  return `/uploads/${options.folder}/${fileName}`;
}
