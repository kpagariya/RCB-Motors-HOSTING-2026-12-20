import { env } from "../env.js";
import { logger } from "./logger.js";

/**
 * Validates critical environment variables at startup.
 * In production, refuses to start if security requirements are not met.
 */
export function validateCriticalEnv(): void {
  const isProduction = env.NODE_ENV === "production";

  if (!isProduction) {
    logger.warn("Running in development mode — skipping strict env validation");
    return;
  }

  const errors: string[] = [];

  // JWT_SECRET must be at least 32 characters and not the example value
  const exampleJwtSecret = "change-me-to-a-long-random-secret-at-least-32-chars";
  if (env.JWT_SECRET.length < 32) {
    errors.push("JWT_SECRET must be at least 32 characters in production");
  }
  if (env.JWT_SECRET === exampleJwtSecret) {
    errors.push("JWT_SECRET must not be the example value in production");
  }

  // OWNER_PASSWORD must not be the example value and must be at least 12 characters
  const exampleOwnerPassword = "RCBMotors@2026";
  if (env.OWNER_PASSWORD.length < 12) {
    errors.push("OWNER_PASSWORD must be at least 12 characters in production");
  }
  if (env.OWNER_PASSWORD === exampleOwnerPassword) {
    errors.push("OWNER_PASSWORD must not be the example value in production");
  }

  if (errors.length > 0) {
    logger.fatal({ errors }, "Critical environment validation failed");
    throw new Error(`Environment validation failed:\n${errors.join("\n")}`);
  }

  logger.info("Critical environment validation passed");
}