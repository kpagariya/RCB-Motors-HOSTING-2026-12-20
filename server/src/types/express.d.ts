import type { AuthUser } from "@rcbmotors/shared";

export {};

declare global {
  namespace Express {
    interface Request {
      validatedQuery?: unknown;
      validatedParams?: unknown;
      user?: AuthUser;
    }
  }
}
