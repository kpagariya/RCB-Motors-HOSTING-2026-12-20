import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const rootEnvPath = fileURLToPath(new URL("../../.env", import.meta.url));
dotenv.config({ path: rootEnvPath });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  CLIENT_URL: z.string().url(),
  SERVER_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  OWNER_USERNAME: z.string().min(3).max(40),
  OWNER_PASSWORD: z.string().min(8),
  PUBLIC_SITE_URL: z.string().url(),
  PHONE: z.string().min(6),
  WHATSAPP_NUMBER: z.string().min(6),
  DEALERSHIP_NAME: z.string().min(1).default("RCB Motors"),
  /** Optional Google Places API (New) credentials for review sync (owner-only). */
  GOOGLE_PLACES_API_KEY: z.string().trim().min(1).optional(),
  GOOGLE_PLACE_ID: z.string().trim().min(1).optional(),
  /** Optional override for the built client directory served in production. */
  CLIENT_DIST_DIR: z.string().optional(),
  /**
   * Optional override for uploaded images. Point this at a persistent disk
   * in production (Render/Railway volume, Docker volume, …) so uploads
   * survive redeploys. Defaults to `server/uploads`.
   */
  UPLOADS_DIR: z.string().optional(),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info")
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:");
  console.error(parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment configuration. Check the repository-root .env file.");
}

export const env = parsed.data;

export const APP_VERSION = "1.0.0";
export const UPLOADS_DIR = env.UPLOADS_DIR
  ? path.resolve(env.UPLOADS_DIR)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../uploads");
