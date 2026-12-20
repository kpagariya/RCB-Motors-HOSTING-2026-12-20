import multer from "multer";
import { Prisma } from "@prisma/client";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { env } from "../env.js";
import { AppError, isAppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", `Route ${req.method} ${req.originalUrl} does not exist.`));
};

function bodyParserError(error: unknown): AppError | null {
  if (error instanceof SyntaxError && "body" in error) {
    return AppError.badRequest("Request body is not valid JSON.");
  }
  if (typeof error === "object" && error !== null && (error as { type?: string }).type === "entity.too.large") {
    return new AppError(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  }
  return null;
}

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  let appError: AppError;

  if (isAppError(error)) {
    appError = error;
  } else if (error instanceof ZodError) {
    appError = new AppError(422, "VALIDATION_ERROR", "Some fields need your attention.", {
      fieldErrors: error.flatten().fieldErrors,
      formErrors: error.flatten().formErrors
    });
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = Array.isArray(error.meta?.target)
        ? (error.meta.target as string[]).join(", ")
        : "value";
      appError = new AppError(409, "CONFLICT", `A record with that ${target} already exists.`);
    } else if (error.code === "P2025") {
      appError = new AppError(404, "NOT_FOUND", "The requested record was not found.");
    } else {
      logger.error({ err: error, code: error.code }, "Prisma request error");
      appError = AppError.internal();
    }
  } else if (error instanceof multer.MulterError) {
    appError =
      error.code === "LIMIT_FILE_SIZE"
        ? new AppError(413, "FILE_TOO_LARGE", "The uploaded file is too large.")
        : AppError.badRequest(error.message);
  } else {
    const parsed = bodyParserError(error);
    if (parsed) {
      appError = parsed;
    } else {
      logger.error(
        { err: error, method: req.method, url: req.originalUrl },
        "Unhandled request error"
      );
      appError = AppError.internal(
        env.NODE_ENV === "production" ? undefined : (error as Error)?.message
      );
    }
  }

  if (appError.statusCode >= 500) {
    logger.error({ err: error, method: req.method, url: req.originalUrl }, appError.message);
  }

  res.status(appError.statusCode).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details === undefined ? {} : { details: appError.details })
    }
  });
};
