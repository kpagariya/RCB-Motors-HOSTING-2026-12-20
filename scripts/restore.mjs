/* global console, process */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import {
  REPO_ROOT,
  backupContainer,
  backupMode,
  cfg,
  extractZipEntry,
  listZipEntries,
  parseDbParts,
  sanitizeDbUrl,
  uploadsDir,
  walkFiles
} from "./backup-lib.mjs";

class RestoreFailure extends Error {}

function fail(message) {
  throw new RestoreFailure(message);
}

function commandAvailable(command) {
  const result = spawnSync(command, ["--version"], { encoding: "utf8" });
  return !result.error;
}

function dockerRunning(container) {
  const result = spawnSync("docker", ["inspect", "-f", "{{.State.Running}}", container], {
    encoding: "utf8"
  });
  return result.status === 0 && String(result.stdout).trim() === "true";
}

/** Asks on stdin. Resolves null when stdin closes before an answer is given. */
function askConfirmation(prompt) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      rl.close();
      resolve(value);
    };
    rl.question(prompt, (answer) => finish(answer));
    rl.on("close", () => finish(null));
  });
}

function restoreDatabase(mode, targetUrl, dumpPath) {
  const parts = parseDbParts(targetUrl);
  if (mode === "docker") {
    const container = backupContainer();
    if (!commandAvailable("docker")) {
      fail("Docker was not found on PATH. Install Docker Desktop/Engine, or set BACKUP_MODE=local to use a local psql.");
    }
    if (!dockerRunning(container)) {
      fail(`Docker container "${container}" is not running. Start it first (e.g. docker compose up -d db), or set BACKUP_MODE=local.`);
    }
    const fd = fs.openSync(dumpPath, "r");
    let result;
    try {
      result = spawnSync(
        "docker",
        ["exec", "-i", container, "psql", "-U", parts.user, "-d", parts.db, "-v", "ON_ERROR_STOP=1"],
        { stdio: [fd, "inherit", "inherit"] }
      );
    } finally {
      fs.closeSync(fd);
    }
    if (result.error) fail(`Could not run psql via Docker: ${result.error.message}`);
    if (result.status !== 0) fail(`psql (Docker) exited with code ${result.status}. See the error above.`);
    return;
  }

  if (!commandAvailable("psql")) {
    fail("psql was not found on PATH. Install the PostgreSQL client tools (it ships with PostgreSQL), add its bin folder to PATH, or set BACKUP_MODE=docker.");
  }
  const result = spawnSync("psql", [sanitizeDbUrl(targetUrl), "-v", "ON_ERROR_STOP=1", "-f", dumpPath], {
    stdio: "inherit"
  });
  if (result.error) {
    if (result.error.code === "ENOENT") fail("psql was not found on PATH.");
    fail(`Could not run psql: ${result.error.message}`);
  }
  if (result.status !== 0) fail(`psql exited with code ${result.status}. See the error above.`);
}

function restoreUploads(mode, extractedUploads, destDir) {
  if (!fs.existsSync(extractedUploads)) {
    console.warn("Backup contains no uploads folder — skipping the uploads restore.");
    return;
  }
  const fileCount = walkFiles(extractedUploads).length;

  if (mode === "docker") {
    const container = backupContainer();
    if (!commandAvailable("docker") || !dockerRunning(container)) {
      fail(`Docker container "${container}" is not available for the uploads restore.`);
    }
    const result = spawnSync("docker", ["cp", `${extractedUploads}/.`, `${container}:/app/server/uploads/`], {
      stdio: "inherit"
    });
    if (result.error || result.status !== 0) {
      fail("Copying uploads into the Docker container failed. See the error above.");
    }
    console.log(`Uploads restored into Docker container ${container} (${fileCount} file(s)).`);
    return;
  }

  const resolvedDest = path.resolve(destDir);
  if (resolvedDest === path.parse(resolvedDest).root || resolvedDest === REPO_ROOT) {
    fail(`Refusing to replace uploads at unsafe path: ${resolvedDest}`);
  }
  fs.rmSync(resolvedDest, { recursive: true, force: true });
  fs.mkdirSync(resolvedDest, { recursive: true });
  fs.cpSync(extractedUploads, resolvedDest, { recursive: true });
  console.log(`Uploads restored to ${resolvedDest} (${fileCount} file(s)).`);
}

async function main() {
  const zipArg = process.argv[2];
  if (!zipArg) {
    fail(`Usage: node scripts/restore.mjs <path-to-backup-zip>\nExample: npm run restore -- backups/rcb-backup-2026-12-19-0200.zip`);
  }
  const zipPath = path.resolve(zipArg);
  if (!fs.existsSync(zipPath)) fail(`Backup zip not found: ${zipPath}`);

  const mode = backupMode();
  const targetUrl = cfg("RESTORE_DATABASE_URL", cfg("DATABASE_URL", ""));
  if (!targetUrl) {
    fail("No target database: set RESTORE_DATABASE_URL or DATABASE_URL in the environment or repo-root .env.");
  }
  const targetParts = parseDbParts(targetUrl);
  const uploadsDest = cfg("RESTORE_UPLOADS_DIR", "") || uploadsDir();

  // Read-only inspection first so the prompt can describe the backup.
  const { entries, buffer } = listZipEntries(zipPath);
  const dumpEntry = entries.find((e) => e.name === "database.sql") ?? entries.find((e) => e.name.endsWith("/database.sql"));
  if (!dumpEntry) fail("Backup zip contains no database.sql — refusing to restore.");
  const uploadsEntryCount = entries.filter((e) => e.name.startsWith("uploads/")).length;

  console.log(`Backup:  ${zipPath}`);
  console.log(`Entries: database.sql + ${uploadsEntryCount} uploads entr${uploadsEntryCount === 1 ? "y" : "ies"}`);
  console.log(`Target:  database "${targetParts.db}" on ${targetParts.host}:${targetParts.port} (${mode} mode)`);
  console.log(`Uploads: ${mode === "docker" ? `container ${backupContainer()}:/app/server/uploads/` : path.resolve(uploadsDest)}`);
  console.log("WARNING: this overwrites the target database contents and uploads folder.");

  const answer = await askConfirmation('Type "restore" and press Enter to continue: ');
  if (!answer || answer.trim() !== "restore") {
    console.error("Restore aborted: confirmation was not given. Nothing was changed.");
    process.exit(1);
  }

  const extractDir = fs.mkdtempSync(path.join(os.tmpdir(), "rcb-restore-"));
  try {
    for (const entry of entries) {
      const name = entry.name.replace(/\\/g, "/");
      const destPath = path.resolve(extractDir, name);
      if (destPath !== extractDir && !destPath.startsWith(extractDir + path.sep)) {
        fail(`Refusing unsafe zip entry path: ${entry.name}`);
      }
      if (name.endsWith("/")) {
        fs.mkdirSync(destPath, { recursive: true });
        continue;
      }
      extractZipEntry(buffer, entry, destPath);
    }

    const dumpPath = path.join(extractDir, dumpEntry.name.replace(/\\/g, "/"));
    console.log("Restoring database...");
    restoreDatabase(mode, targetUrl, dumpPath);
    console.log("Database restored.");

    console.log("Restoring uploads...");
    restoreUploads(mode, path.join(extractDir, "uploads"), uploadsDest);
    console.log("Restore complete.");
  } finally {
    fs.rmSync(extractDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`Restore failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
