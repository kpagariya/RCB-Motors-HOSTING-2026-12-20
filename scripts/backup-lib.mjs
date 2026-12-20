/* global Buffer, URL, process */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync, inflateRawSync } from "node:zlib";

/** Repo root = parent folder of scripts/. */
export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseEnvFile(filePath) {
  const values = {};
  if (!fs.existsSync(filePath)) return values;
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

const fileEnv = parseEnvFile(path.join(REPO_ROOT, ".env"));

/** Config lookup: process environment wins, then repo-root .env, then fallback. */
export function cfg(key, fallback) {
  if (process.env[key] !== undefined && process.env[key] !== "") return process.env[key];
  if (fileEnv[key] !== undefined && fileEnv[key] !== "") return fileEnv[key];
  return fallback;
}

export function backupMode() {
  const mode = String(cfg("BACKUP_MODE", "local")).trim().toLowerCase();
  if (mode !== "local" && mode !== "docker") {
    throw new Error(`Invalid BACKUP_MODE "${mode}". Use "local" or "docker".`);
  }
  return mode;
}

export function backupContainer() {
  return String(cfg("BACKUP_DOCKER_CONTAINER", "rcb-motors-db")).trim();
}

export function backupKeep() {
  const raw = Number.parseInt(String(cfg("BACKUP_KEEP", "14")), 10);
  if (!Number.isInteger(raw) || raw < 1) {
    throw new Error("Invalid BACKUP_KEEP. Use a positive integer (default 14).");
  }
  return raw;
}

/**
 * Strips Prisma-only query params (e.g. ?schema=public) that libpq tools
 * (pg_dump/psql) would reject.
 */
export function sanitizeDbUrl(rawUrl) {
  if (!rawUrl) return rawUrl;
  try {
    const url = new URL(rawUrl);
    url.searchParams.delete("schema");
    return url.toString();
  } catch {
    return rawUrl;
  }
}

export function parseDbParts(rawUrl) {
  const fallback = { user: "postgres", db: "rcb_motors", host: "localhost", port: "5432" };
  try {
    const url = new URL(rawUrl);
    return {
      user: decodeURIComponent(url.username) || fallback.user,
      db: decodeURIComponent(url.pathname.replace(/^\//, "")) || fallback.db,
      host: url.hostname || fallback.host,
      port: url.port || fallback.port
    };
  } catch {
    return fallback;
  }
}

export function uploadsDir() {
  const raw = cfg("UPLOADS_DIR", "");
  if (raw) return path.isAbsolute(raw) ? raw : path.resolve(REPO_ROOT, raw);
  return path.join(REPO_ROOT, "server", "uploads");
}

/* -------------------------------------------------------------------------- */
/* Minimal ZIP writer/reader (store + deflate, no external dependency)        */
/* -------------------------------------------------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

/**
 * Writes entries ([{ name, data?, filePath?, isDir? }]) to zipPath.
 * Names use forward slashes. Returns the zip size in bytes.
 */
export function writeZip(zipPath, entries) {
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const data = entry.isDir
      ? Buffer.alloc(0)
      : entry.data !== undefined
        ? entry.data
        : fs.readFileSync(entry.filePath);
    const mtime = entry.filePath && fs.existsSync(entry.filePath) ? fs.statSync(entry.filePath).mtime : new Date();
    const { dosTime, dosDate } = dosDateTime(mtime);
    const crc = crc32(data);

    let method = 0;
    let stored = data;
    if (!entry.isDir && data.length > 0) {
      const deflated = deflateRawSync(data, { level: 6 });
      if (deflated.length < data.length) {
        method = 8;
        stored = deflated;
      }
    }

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(stored.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(stored.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);

    localChunks.push(local, nameBuf, stored);
    centralChunks.push(central, nameBuf);
    offset += local.length + nameBuf.length + stored.length;
  }

  const centralSize = centralChunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);

  const fd = fs.openSync(zipPath, "w");
  try {
    for (const chunk of localChunks) fs.writeSync(fd, chunk);
    for (const chunk of centralChunks) fs.writeSync(fd, chunk);
    fs.writeSync(fd, eocd);
  } finally {
    fs.closeSync(fd);
  }
  return fs.statSync(zipPath).size;
}

/** Parses the central directory. Returns [{ name, method, crc, compSize, uncompSize, localOffset }]. */
export function listZipEntries(zipPath) {
  const buf = fs.readFileSync(zipPath);
  const scanStart = Math.max(0, buf.length - 65557);
  let eocdAt = -1;
  for (let i = buf.length - 22; i >= scanStart; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdAt = i;
      break;
    }
  }
  if (eocdAt === -1) throw new Error(`Not a valid zip file (no end-of-central-directory record): ${zipPath}`);

  const count = buf.readUInt16LE(eocdAt + 10);
  let cursor = buf.readUInt32LE(eocdAt + 16);
  const entries = [];

  for (let n = 0; n < count; n += 1) {
    if (buf.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error("Corrupt zip file (bad central directory entry).");
    }
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    entries.push({
      name: buf.toString("utf8", cursor + 46, cursor + 46 + nameLen),
      method: buf.readUInt16LE(cursor + 10),
      crc: buf.readUInt32LE(cursor + 16),
      compSize: buf.readUInt32LE(cursor + 20),
      uncompSize: buf.readUInt32LE(cursor + 24),
      localOffset: buf.readUInt32LE(cursor + 42)
    });
    cursor += 46 + nameLen + extraLen + commentLen;
  }
  return { entries, buffer: buf };
}

/** Extracts one entry (already listed) to destPath, verifying its CRC. */
export function extractZipEntry(buffer, entry, destPath) {
  const nameLen = buffer.readUInt16LE(entry.localOffset + 26);
  const extraLen = buffer.readUInt16LE(entry.localOffset + 28);
  const dataStart = entry.localOffset + 30 + nameLen + extraLen;
  const stored = buffer.subarray(dataStart, dataStart + entry.compSize);

  let data;
  if (entry.method === 0) data = Buffer.from(stored);
  else if (entry.method === 8) data = inflateRawSync(stored);
  else throw new Error(`Unsupported zip compression method ${entry.method} for "${entry.name}".`);

  if (data.length !== entry.uncompSize) {
    throw new Error(`Corrupt zip entry "${entry.name}": size mismatch.`);
  }
  if (crc32(data) !== entry.crc) {
    throw new Error(`Corrupt zip entry "${entry.name}": CRC check failed.`);
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, data);
}

/** Recursively lists files under dir (absolute paths). Missing dir -> []. */
export function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const child of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, child.name);
      if (child.isDirectory()) stack.push(full);
      else if (child.isFile()) out.push(full);
    }
  }
  return out.sort();
}

export function toPosix(p) {
  return p.split(path.sep).join("/");
}
