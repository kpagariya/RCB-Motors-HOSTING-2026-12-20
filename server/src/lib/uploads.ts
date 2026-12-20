import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import multer from "multer";
import sharp from "sharp";
import type { Request } from "express";
import { UPLOADS_DIR } from "../env.js";
import { AppError } from "./errors.js";

export const CAR_UPLOAD_DIR = path.join(UPLOADS_DIR, "cars");
export const CONTENT_UPLOAD_DIR = path.join(UPLOADS_DIR, "content");
export const SELL_LEAD_UPLOAD_DIR = path.join(UPLOADS_DIR, "sell-leads");
export const LOGO_UPLOAD_DIR = path.join(UPLOADS_DIR, "logos");
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ACCEPTED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const ACCEPTED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const LOGO_ACCEPTED_MIME = new Set([...ACCEPTED_MIME, "image/svg+xml"]);
const LOGO_ACCEPTED_EXTENSIONS = new Set([...ACCEPTED_EXTENSIONS, ".svg"]);

await fs.mkdir(CAR_UPLOAD_DIR, { recursive: true });
await fs.mkdir(CONTENT_UPLOAD_DIR, { recursive: true });
await fs.mkdir(SELL_LEAD_UPLOAD_DIR, { recursive: true });
await fs.mkdir(LOGO_UPLOAD_DIR, { recursive: true });

/** Hard caps applied to the decoded bytes: protects against decompression bombs. */
const MAX_DIMENSION_PX = 8000;
const MAX_PIXELS = 40_000_000;

const FORMAT_EXTENSIONS: Record<string, string[]> = {
  jpeg: [".jpg", ".jpeg"],
  png: [".png"],
  webp: [".webp"],
  svg: [".svg"]
};

/**
 * Validates the format detected from the file bytes (sharp metadata) against
 * the filename extension, then enforces dimension/pixel caps. Re-encoding
 * with sharp (never `.withMetadata()`) strips EXIF and other metadata.
 */
function assertDecodedImage(metadata: sharp.Metadata, extension: string, message: string): void {
  const allowedExtensions = metadata.format ? FORMAT_EXTENSIONS[metadata.format] : undefined;
  if (!allowedExtensions || !allowedExtensions.includes(extension)) {
    throw AppError.badRequest(message);
  }
  const { width, height } = metadata;
  if (!width || !height || width > MAX_DIMENSION_PX || height > MAX_DIMENSION_PX || width * height > MAX_PIXELS) {
    throw AppError.badRequest("That image is too large. Try a smaller file.");
  }
}

function fileFilter(
  _req: Request,
  file: Express.Multer.File,
  callback: multer.FileFilterCallback
) {
  const extension = path.extname(file.originalname).toLowerCase();
  if (!ACCEPTED_MIME.has(file.mimetype) || !ACCEPTED_EXTENSIONS.has(extension)) {
    callback(
      AppError.badRequest("Upload a JPG, PNG or WebP image. Other formats are not supported.")
    );
    return;
  }
  callback(null, true);
}

/**
 * Local storage helper. Swapping this for S3/Cloudinary means replacing
 * `processCarImage` and `removeStoredFile`; the route contract stays the same.
 */
export const carImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 20 },
  fileFilter
});

export interface StoredCarImage {
  url: string;
  thumbnailUrl: string;
  width: number;
  height: number;
}

function safeBaseName(slug: string): string {
  const base = slug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base.length > 0 ? base : "car";
}

/**
 * Re-encodes every upload to WebP and writes a 640px thumbnail.
 * Sharp's metadata check catches files that lie about their MIME type.
 */
export async function processCarImage(
  buffer: Buffer,
  originalName: string,
  slug: string
): Promise<StoredCarImage> {
  const extension = path.extname(originalName).toLowerCase();
  if (!ACCEPTED_EXTENSIONS.has(extension)) {
    throw AppError.badRequest("Upload a JPG, PNG or WebP image.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    throw AppError.badRequest("That image could not be read. Try a different file.");
  }

  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw AppError.badRequest("Upload a JPG, PNG or WebP image.");
  }
  assertDecodedImage(metadata, extension, "Upload a JPG, PNG or WebP image.");

  const stem = `${safeBaseName(slug)}-${Date.now()}-${randomBytes(8).toString("hex")}`;
  const fileName = `${stem}.webp`;
  const thumbName = `${stem}-thumb.webp`;

  const full = await sharp(buffer, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(path.join(CAR_UPLOAD_DIR, fileName));

  const thumb = await sharp(buffer, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: 640, height: 640, fit: "cover", withoutEnlargement: true })
    .webp({ quality: 76, effort: 4 })
    .toFile(path.join(CAR_UPLOAD_DIR, thumbName));

  return {
    url: `/uploads/cars/${fileName}`,
    thumbnailUrl: `/uploads/cars/${thumbName}`,
    width: full.width,
    height: full.height ?? thumb.height
  };
}

/** Deletes one local upload. Ignores missing files and paths outside /uploads. */
export async function removeStoredFile(url: string | null | undefined): Promise<void> {
  if (!url || !url.startsWith("/uploads/")) return;

  const resolved = path.resolve(UPLOADS_DIR, `.${url.slice("/uploads".length)}`);
  const relative = path.relative(UPLOADS_DIR, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return;

  try {
    await fs.unlink(resolved);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw error;
  }
  // Client logos also store a light-mode sibling ("<stem>-light.webp");
  // remove it together with the main file so no orphan is left behind.
  if (url.startsWith("/uploads/logos/") && url.endsWith(".webp")) {
    const lightUrl = `${url.slice(0, -".webp".length)}-light.webp`;
    const lightResolved = path.resolve(UPLOADS_DIR, `.${lightUrl.slice("/uploads".length)}`);
    try {
      await fs.unlink(lightResolved);
    } catch {
      // No light variant was generated for this logo — nothing to clean up.
    }
  }
}

export const uploadLimits = { maxFileBytes: MAX_FILE_BYTES, acceptedMime: [...ACCEPTED_MIME] };

/* -------------------------------------------------------------------------- */
/* Content images (logos, banners, blog covers, SEO previews)                 */
/* -------------------------------------------------------------------------- */

export interface StoredContentImage {
  url: string;
  width: number;
  height: number | null;
}

export const contentImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
  fileFilter
});

/**
 * Re-encodes a content image to WebP. Wide images are capped at 2000px,
 * while square logo-style uploads are preserved up to 1024px.
 */
export async function processContentImage(
  buffer: Buffer,
  originalName: string
): Promise<StoredContentImage> {
  const extension = path.extname(originalName).toLowerCase();
  if (!ACCEPTED_EXTENSIONS.has(extension)) {
    throw AppError.badRequest("Upload a JPG, PNG or WebP image.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    throw AppError.badRequest("That image could not be read. Try a different file.");
  }

  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw AppError.badRequest("Upload a JPG, PNG or WebP image.");
  }
  assertDecodedImage(metadata, extension, "Upload a JPG, PNG or WebP image.");

  const limit = Math.max(1024, Math.min(2000, metadata.width ?? 1600));
  const fileName = `content-${Date.now()}-${randomBytes(8).toString("hex")}.webp`;

  const output = await sharp(buffer, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: limit, height: limit * 2, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(path.join(CONTENT_UPLOAD_DIR, fileName));

  return {
    url: `/uploads/content/${fileName}`,
    width: output.width,
    height: output.height ?? null
  };
}

/* -------------------------------------------------------------------------- */
/* Sell-lead photos (public "sell your car" form, up to 6 images)             */
/* -------------------------------------------------------------------------- */

export interface StoredSellLeadImage {
  url: string;
  width: number;
  height: number;
}

/** Accepts at most six photos per submission, mirroring the form's limit. */
export const sellLeadPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 6 },
  fileFilter
});

/**
 * Re-encodes one sell-lead photo to WebP. The sharp metadata check rejects
 * files that lie about their type, exactly like car uploads.
 */
export async function processSellLeadImage(
  buffer: Buffer,
  originalName: string
): Promise<StoredSellLeadImage> {
  const extension = path.extname(originalName).toLowerCase();
  if (!ACCEPTED_EXTENSIONS.has(extension)) {
    throw AppError.badRequest("Upload JPG, PNG or WebP photos only.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    throw AppError.badRequest("One of the photos could not be read. Try a different file.");
  }

  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw AppError.badRequest("Upload JPG, PNG or WebP photos only.");
  }
  assertDecodedImage(metadata, extension, "Upload JPG, PNG or WebP photos only.");

  const fileName = `sell-${Date.now()}-${randomBytes(8).toString("hex")}.webp`;
  const output = await sharp(buffer, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(path.join(SELL_LEAD_UPLOAD_DIR, fileName));

  return {
    url: `/uploads/sell-leads/${fileName}`,
    width: output.width,
    height: output.height ?? output.width
  };
}

/* -------------------------------------------------------------------------- */
/* Client logos (max 2 MB; SVG is rasterised to WebP by sharp, never stored)  */
/* -------------------------------------------------------------------------- */

export interface StoredLogoImage {
  url: string;
  width: number;
  height: number;
}

function logoFileFilter(
  _req: Request,
  file: Express.Multer.File,
  callback: multer.FileFilterCallback
) {
  const extension = path.extname(file.originalname).toLowerCase();
  if (!LOGO_ACCEPTED_MIME.has(file.mimetype) || !LOGO_ACCEPTED_EXTENSIONS.has(extension)) {
    callback(
      AppError.badRequest("Upload a PNG, JPG, WebP or SVG logo. Other formats are not supported.")
    );
    return;
  }
  callback(null, true);
}

export const logoImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LOGO_BYTES, files: 1 },
  fileFilter: logoFileFilter
});

/** Average colour of the four corner pixels of a raw RGBA buffer. */
function cornerColour(data: Uint8Array, width: number, height: number): [number, number, number] {
  const pixels = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + width - 1) * 4
  ];
  const totals: [number, number, number] = [0, 0, 0];
  for (const offset of pixels) {
    totals[0] += data[offset] ?? 0;
    totals[1] += data[offset + 1] ?? 0;
    totals[2] += data[offset + 2] ?? 0;
  }
  return [totals[0] / 4, totals[1] / 4, totals[2] / 4];
}

/**
 * Builds the light-mode variant of a dark-background logo: the background
 * (near-black pixels connected to the image edges) becomes transparent, and
 * near-white foreground that touches that background (wordmark text set in
 * white for a dark tile) is recoloured near-black so it stays legible on a
 * white tile. White artwork enclosed inside the logo itself (e.g. letters
 * inside a dark roundel) is left untouched. Returns null when the logo does
 * not have a dark background, in which case the original serves both themes.
 */
async function makeLightLogoVariant(buffer: Buffer): Promise<Buffer | null> {
  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const pixelCount = width * height;
  const [bgR, bgG, bgB] = cornerColour(data, width, height);
  const bgLuminance = 0.2126 * bgR + 0.7152 * bgG + 0.0722 * bgB;
  if (bgLuminance > 50) return null;

  const isBackground = (index: number): boolean => {
    const offset = index * 4;
    const r = data[offset] ?? 0;
    const g = data[offset + 1] ?? 0;
    const b = data[offset + 2] ?? 0;
    const distance = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
    return distance < 48 && 0.2126 * r + 0.7152 * g + 0.0722 * b < 70;
  };

  // Flood-fill the edge-connected background.
  const background = new Uint8Array(pixelCount);
  const stack: number[] = [];
  for (let x = 0; x < width; x += 1) {
    stack.push(x, (height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    stack.push(y * width, y * width + width - 1);
  }
  while (stack.length > 0) {
    const index = stack.pop() as number;
    if (background[index] === 1 || !isBackground(index)) continue;
    background[index] = 1;
    const x = index % width;
    const y = Math.floor(index / width);
    if (x > 0) stack.push(index - 1);
    if (x < width - 1) stack.push(index + 1);
    if (y > 0) stack.push(index - width);
    if (y < height - 1) stack.push(index + width);
  }

  // Enclosed background pockets the flood fill cannot reach — letter
  // counters (the inside of "O", "A", "B"…) and similar hollows filled with
  // the background colour. Left opaque they render as black spots inside
  // the artwork on a light tile, so small enclosed pockets of background
  // colour are removed too. Large enclosed dark areas (a roundel's black
  // ring, a disc) are real artwork and stay.
  const pocketVisited = new Uint8Array(pixelCount);
  const maxPocketArea = Math.max(4000, Math.round(pixelCount * 0.008));
  for (let start = 0; start < pixelCount; start += 1) {
    if (pocketVisited[start] === 1 || background[start] === 1 || !isBackground(start)) continue;
    const component: number[] = [];
    let minX = width, maxX = 0, minY = height, maxY = 0, distanceTotal = 0;
    const queue: number[] = [start];
    pocketVisited[start] = 1;
    while (queue.length > 0) {
      const index = queue.pop() as number;
      component.push(index);
      const pOffset = index * 4;
      distanceTotal += Math.max(
        Math.abs((data[pOffset] ?? 0) - bgR),
        Math.abs((data[pOffset + 1] ?? 0) - bgG),
        Math.abs((data[pOffset + 2] ?? 0) - bgB)
      );
      const x = index % width;
      const y = Math.floor(index / width);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const neighbours = [
        x > 0 ? index - 1 : -1,
        x < width - 1 ? index + 1 : -1,
        y > 0 ? index - width : -1,
        y < height - 1 ? index + width : -1
      ];
      for (const neighbour of neighbours) {
        if (neighbour < 0 || pocketVisited[neighbour] === 1) continue;
        if (background[neighbour] === 0 && isBackground(neighbour)) {
          pocketVisited[neighbour] = 1;
          queue.push(neighbour);
        }
      }
    }
    const pocketWidth = maxX - minX + 1;
    const pocketHeight = maxY - minY + 1;
    // A counter is flat background colour (mean distance near zero), compact,
    // and never a tall thin sliver — those are ring overlaps and shaded
    // artwork, which must stay opaque.
    if (
      component.length <= maxPocketArea &&
      pocketWidth <= width * 0.15 &&
      pocketHeight <= height * 0.3 &&
      pocketWidth / pocketHeight >= 0.45 &&
      distanceTotal / component.length <= 15
    ) {
      for (const index of component) background[index] = 1;
    }
  }

  // Recolour near-white components that border the removed background.
  const visited = new Uint8Array(pixelCount);
  const isNearWhite = (index: number): boolean => {
    const offset = index * 4;
    return (data[offset] ?? 0) > 170 && (data[offset + 1] ?? 0) > 170 && (data[offset + 2] ?? 0) > 170;
  };
  for (let start = 0; start < pixelCount; start += 1) {
    if (visited[start] === 1 || background[start] === 1 || !isNearWhite(start)) continue;
    const component: number[] = [];
    let touchesBackground = false;
    const queue: number[] = [start];
    visited[start] = 1;
    while (queue.length > 0) {
      const index = queue.pop() as number;
      component.push(index);
      const x = index % width;
      const y = Math.floor(index / width);
      const neighbours = [
        x > 0 ? index - 1 : -1,
        x < width - 1 ? index + 1 : -1,
        y > 0 ? index - width : -1,
        y < height - 1 ? index + width : -1
      ];
      for (const neighbour of neighbours) {
        if (neighbour < 0) continue;
        if (background[neighbour] === 1) touchesBackground = true;
        if (visited[neighbour] === 0 && background[neighbour] === 0 && isNearWhite(neighbour)) {
          visited[neighbour] = 1;
          queue.push(neighbour);
        }
      }
    }
    if (touchesBackground) {
      for (const index of component) {
        const offset = index * 4;
        data[offset] = 24;
        data[offset + 1] = 24;
        data[offset + 2] = 24;
      }
    }
  }

  // Background becomes transparent; feather the artwork edge by ramping the
  // alpha of near-background pixels adjacent to the removed region.
  for (let index = 0; index < pixelCount; index += 1) {
    const offset = index * 4;
    if (background[index] === 1) {
      data[offset + 3] = 0;
      continue;
    }
    const r = data[offset] ?? 0;
    const g = data[offset + 1] ?? 0;
    const b = data[offset + 2] ?? 0;
    const distance = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
    const x = index % width;
    const y = Math.floor(index / width);
    const touchesBackground =
      (x > 0 && background[index - 1] === 1) ||
      (x < width - 1 && background[index + 1] === 1) ||
      (y > 0 && background[index - width] === 1) ||
      (y < height - 1 && background[index + width] === 1);
    if (distance < 48 && touchesBackground) {
      data[offset + 3] = Math.round((distance / 48) * 255);
    }
  }

  return sharp(data, { raw: { width, height, channels: 4 } })
    .webp({ quality: 88, effort: 4 })
    .toBuffer();
}

/**
 * Trims uniform margins so the artwork itself fills its tile, then restores a
 * small even pad (transparent for alpha logos, corner colour otherwise).
 * Returns the input unchanged when the image has no uniform margin to trim.
 */
async function trimLogoImage(buffer: Buffer): Promise<Buffer> {
  const meta = await sharp(buffer).metadata();
  const { data: cornerData, info: cornerInfo } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [bgR, bgG, bgB] = cornerColour(cornerData, cornerInfo.width, cornerInfo.height);
  const padBackground: sharp.Color = meta.hasAlpha
    ? { r: 0, g: 0, b: 0, alpha: 0 }
    : { r: Math.round(bgR), g: Math.round(bgG), b: Math.round(bgB), alpha: 1 };
  return sharp(buffer)
    .trim()
    .extend({ top: 12, bottom: 12, left: 12, right: 12, background: padBackground })
    .webp({ quality: 88, effort: 4 })
    .toBuffer()
    .catch(() => buffer);
}

/**
 * Re-encodes a client logo to WebP. SVG uploads are rasterised by sharp, so
 * any script or external reference in the source never reaches the site;
 * the stored file is always a plain WebP image. Uniform margins are trimmed
 * (with a small even pad restored) so the artwork itself fills its tile, and
 * dark-background logos also get a "<stem>-light.webp" sibling for light mode.
 */
export async function processLogoImage(
  buffer: Buffer,
  originalName: string
): Promise<StoredLogoImage> {
  const extension = path.extname(originalName).toLowerCase();
  if (!LOGO_ACCEPTED_EXTENSIONS.has(extension)) {
    throw AppError.badRequest("Upload a PNG, JPG, WebP or SVG logo.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    throw AppError.badRequest("That logo could not be read. Try a different file.");
  }

  if (!metadata.format || !["jpeg", "png", "webp", "svg"].includes(metadata.format)) {
    throw AppError.badRequest("Upload a PNG, JPG, WebP or SVG logo.");
  }
  // SVG carries no intrinsic pixel size at low density; dimension caps apply to raster formats.
  if (metadata.format !== "svg") {
    assertDecodedImage(metadata, extension, "Upload a PNG, JPG, WebP or SVG logo.");
  } else if (FORMAT_EXTENSIONS.svg?.includes(extension) !== true) {
    throw AppError.badRequest("Upload a PNG, JPG, WebP or SVG logo.");
  }

  const stem = `logo-${Date.now()}-${randomBytes(8).toString("hex")}`;
  const fileName = `${stem}.webp`;
  const input =
    metadata.format === "svg"
      ? sharp(buffer, { density: 200, limitInputPixels: MAX_PIXELS })
      : sharp(buffer, { limitInputPixels: MAX_PIXELS });
  const resized = await input
    .rotate()
    .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88, effort: 4 })
    .toBuffer();

  const trimmed = await trimLogoImage(resized);
  const output = await sharp(trimmed)
    .toFile(path.join(LOGO_UPLOAD_DIR, fileName));

  // Light-mode sibling for dark-background logos (see makeLightLogoVariant).
  const lightVariant = await makeLightLogoVariant(trimmed).catch(() => null);
  if (lightVariant) {
    await fs.writeFile(path.join(LOGO_UPLOAD_DIR, `${stem}-light.webp`), lightVariant);
  }

  return {
    url: `/uploads/logos/${fileName}`,
    width: output.width,
    height: output.height ?? output.width
  };
}

/**
 * Rebuilds one already-stored logo in place with the current processing
 * (margin trim + light-mode sibling) under its existing file name, so
 * Client.logoUrl references keep working. Used by
 * scripts/backfill-client-logo-variants.mjs for logos uploaded before those
 * steps existed. Returns true when a light-mode sibling was created.
 */
export async function rebuildStoredLogo(fileName: string): Promise<boolean> {
  const safeName = path.basename(fileName);
  if (!safeName.endsWith(".webp") || safeName.endsWith("-light.webp")) return false;
  const filePath = path.join(LOGO_UPLOAD_DIR, safeName);
  const original = await fs.readFile(filePath);
  const trimmed = await trimLogoImage(original);
  await fs.writeFile(filePath, trimmed);
  const lightVariant = await makeLightLogoVariant(trimmed).catch(() => null);
  if (lightVariant) {
    const stem = safeName.slice(0, -".webp".length);
    await fs.writeFile(path.join(LOGO_UPLOAD_DIR, `${stem}-light.webp`), lightVariant);
  }
  return lightVariant !== null;
}
