/* global console, process */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  REPO_ROOT,
  backupKeep,
  backupMode,
  backupContainer,
  cfg,
  parseDbParts,
  sanitizeDbUrl,
  toPosix,
  uploadsDir,
  walkFiles,
  writeZip
} from "./backup-lib.mjs";

class BackupFailure extends Error {}

function fail(message) {
  throw new BackupFailure(message);
}

function commandAvailable(command, args = ["--version"]) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  return !result.error;
}

function dockerRunning(container) {
  const result = spawnSync("docker", ["inspect", "-f", "{{.State.Running}}", container], {
    encoding: "utf8"
  });
  return result.status === 0 && String(result.stdout).trim() === "true";
}

function stamp(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

function runPgDump(mode, dumpPath) {
  const databaseUrl = cfg("DATABASE_URL", "");
  if (!databaseUrl) {
    fail("DATABASE_URL is not set (checked the process environment and repo-root .env).");
  }
  const parts = parseDbParts(databaseUrl);
  const dumpArgs = ["--format=plain", "--clean", "--if-exists", "--no-owner", "--no-privileges"];

  const fd = fs.openSync(dumpPath, "w");
  let result;
  try {
    if (mode === "docker") {
      const container = backupContainer();
      if (!commandAvailable("docker")) {
        fail("Docker was not found on PATH. Install Docker Desktop/Engine, or set BACKUP_MODE=local to use a local pg_dump.");
      }
      if (!dockerRunning(container)) {
        fail(`Docker container "${container}" is not running. Start it first (e.g. docker compose up -d db), or set BACKUP_MODE=local.`);
      }
      result = spawnSync(
        "docker",
        ["exec", container, "pg_dump", "-U", parts.user, "-d", parts.db, ...dumpArgs],
        { stdio: ["ignore", fd, "inherit"] }
      );
    } else {
      if (!commandAvailable("pg_dump")) {
        fail("pg_dump was not found on PATH. Install the PostgreSQL client tools (it ships with PostgreSQL), add its bin folder to PATH, or set BACKUP_MODE=docker.");
      }
      result = spawnSync("pg_dump", [...dumpArgs, sanitizeDbUrl(databaseUrl)], {
        stdio: ["ignore", fd, "inherit"]
      });
    }
  } finally {
    fs.closeSync(fd);
  }

  if (result.error) {
    if (result.error.code === "ENOENT") {
      fail(mode === "docker" ? "Docker was not found on PATH." : "pg_dump was not found on PATH.");
    }
    fail(`Could not run pg_dump: ${result.error.message}`);
  }
  if (result.status !== 0) {
    fail(`pg_dump exited with code ${result.status}. See the error above.`);
  }
  if (!fs.existsSync(dumpPath) || fs.statSync(dumpPath).size === 0) {
    fail("pg_dump produced an empty dump file.");
  }
}

function pruneOldBackups(backupsDir, keep, currentZip) {
  const pattern = /^rcb-backup-\d{4}-\d{2}-\d{2}-\d{4}\.zip$/;
  const zips = fs
    .readdirSync(backupsDir)
    .filter((name) => pattern.test(name))
    .map((name) => {
      const full = path.join(backupsDir, name);
      return { name, full, mtime: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime || b.name.localeCompare(a.name));

  for (const old of zips.slice(keep)) {
    if (old.full === currentZip) continue;
    fs.unlinkSync(old.full);
    console.log(`Deleted old backup: ${old.name}`);
  }
}

function main() {
  const mode = backupMode();
  const keep = backupKeep();
  const backupsDir = path.join(REPO_ROOT, "backups");
  fs.mkdirSync(backupsDir, { recursive: true });

  const stagingDir = fs.mkdtempSync(path.join(backupsDir, "staging-"));
  try {
    const dumpPath = path.join(stagingDir, "database.sql");
    console.log(`Running pg_dump (${mode} mode)...`);
    runPgDump(mode, dumpPath);
    const dumpSize = fs.statSync(dumpPath).size;
    console.log(`Database dump: ${dumpSize} bytes`);

    const entries = [{ name: "database.sql", filePath: dumpPath }];
    const uploadsSource = uploadsDir();
    const uploadsDest = path.join(stagingDir, "uploads");
    entries.push({ name: "uploads/", isDir: true });

    if (fs.existsSync(uploadsSource)) {
      for (const filePath of walkFiles(uploadsSource)) {
        const rel = path.relative(uploadsSource, filePath);
        const segments = rel.split(path.sep);
        // Defence in depth: never archive secrets or dependencies.
        if (segments.includes("node_modules") || segments.includes(".env")) {
          console.log(`Skipping excluded path: ${rel}`);
          continue;
        }
        fs.mkdirSync(path.dirname(path.join(uploadsDest, rel)), { recursive: true });
        entries.push({ name: `uploads/${toPosix(rel)}`, filePath });
      }
    } else {
      console.warn(`Uploads folder not found at ${uploadsSource} — backing up the database only.`);
    }

    const zipName = `rcb-backup-${stamp(new Date())}.zip`;
    const zipPath = path.join(backupsDir, zipName);
    const zipSize = writeZip(zipPath, entries);
    console.log(`Backup created: ${zipPath}`);
    console.log(`Size: ${zipSize} bytes`);

    pruneOldBackups(backupsDir, keep, zipPath);
    console.log(`Retention: keeping the newest ${keep} backup(s).`);
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true });
  }
}

try {
  main();
} catch (error) {
  console.error(
    `Backup failed: ${error instanceof BackupFailure ? error.message : error instanceof Error ? error.message : String(error)}`
  );
  process.exit(1);
}
