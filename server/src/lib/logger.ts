import { pino } from "pino";
import { env } from "../env.js";

export const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: "rcb-motors-api" },
  ...(env.NODE_ENV === "production"
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:standard",
            ignore: "pid,hostname,service"
          }
        }
      })
});
