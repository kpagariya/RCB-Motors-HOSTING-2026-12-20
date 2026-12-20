import cron, { type ScheduledTask } from "node-cron";
import { writeAuditLog } from "../lib/audit.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";

/**
 * Releases reservations whose `reservedUntil` has passed. Each release is
 * recorded in the car's status history and in the audit log with no acting
 * user (the scheduler did it).
 */
export async function releaseExpiredReservations(now = new Date()): Promise<number> {
  const expired = await prisma.car.findMany({
    where: {
      status: "RESERVED",
      reservedUntil: { not: null, lte: now }
    },
    select: {
      id: true,
      stockId: true,
      title: true,
      reservedUntil: true,
      tokenAmount: true
    }
  });

  let released = 0;

  for (const car of expired) {
    try {
      await prisma.car.update({
        where: { id: car.id },
        data: {
          status: "AVAILABLE",
          reservedUntil: null,
          tokenAmount: null,
          statusHistory: {
            create: {
              status: "AVAILABLE",
              note: "Reservation expired; automatically released back to available stock"
            }
          }
        }
      });

      await writeAuditLog({
        action: "AUTO_RELEASE_RESERVATION",
        entity: "Car",
        entityId: car.id,
        before: {
          status: "RESERVED",
          reservedUntil: car.reservedUntil,
          tokenAmount: car.tokenAmount
        },
        after: { status: "AVAILABLE", reservedUntil: null, tokenAmount: null },
        meta: { stockId: car.stockId, title: car.title, reason: "reservation_expired" }
      });

      released += 1;
      logger.info({ carId: car.id, stockId: car.stockId }, "Expired reservation released");
    } catch (error) {
      logger.error(
        { err: error, carId: car.id, stockId: car.stockId },
        "Could not release expired reservation"
      );
    }
  }

  return released;
}

let task: ScheduledTask | null = null;

/** Runs every 10 seconds; a reservation can be short for a same-day hold. */
export function startReservationSweeper(): ScheduledTask {
  if (task) return task;

  task = cron.schedule("*/10 * * * * *", () => {
    void releaseExpiredReservations().catch((error) => {
      logger.error({ err: error }, "Reservation sweeper failed");
    });
  });

  logger.info("Reservation sweeper started (every 10 seconds)");
  return task;
}

export function stopReservationSweeper(): void {
  if (task) {
    task.stop();
    task = null;
  }
}
