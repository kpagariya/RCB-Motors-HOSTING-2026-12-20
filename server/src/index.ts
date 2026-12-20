import { app } from "./app.js";
import { env } from "./env.js";
import { startReservationSweeper, stopReservationSweeper } from "./jobs/reservation-sweeper.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { validateCriticalEnv } from "./lib/env-validation.js";

async function start() {
  // Validate critical environment variables before connecting to DB
  validateCriticalEnv();

  try {
    await prisma.$connect();
    logger.info("Database connection established");
  } catch (error) {
    logger.fatal({ err: error }, "Could not connect to PostgreSQL. Is the database running?");
    process.exit(1);
  }

  const server = app.listen(env.SERVER_PORT, () => {
    logger.info(
      `RCB Motors API listening on http://localhost:${env.SERVER_PORT} (${env.NODE_ENV})`
    );
  });

  startReservationSweeper();

  const shutdown = (signal: string) => {
    logger.info({ signal }, "Shutting down API");
    stopReservationSweeper();
    server.close(async () => {
      await prisma.$disconnect();
      logger.info("Shutdown complete");
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "Unhandled promise rejection");
});

start();
