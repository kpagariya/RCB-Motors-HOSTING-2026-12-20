import { Router } from "express";
import { healthRouter } from "./health.js";
import { showroomsRouter } from "./showrooms.js";
import { authRouter } from "./auth.js";
import { carsRouter } from "./cars.js";
import { contentRouter } from "./content.js";
import { leadsRouter } from "./leads.js";
import { seoRouter } from "./seo.js";
import { homeRouter, settingsRouter } from "./home.js";
import { aboutRouter, clientsRouter, foundersRouter, reviewsRouter } from "./profile.js";
import { adminRouter } from "./admin/index.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/showrooms", showroomsRouter);
apiRouter.use("/cars", carsRouter);
apiRouter.use("/home", homeRouter);
apiRouter.use("/settings", settingsRouter);
apiRouter.use("/content", contentRouter);
apiRouter.use("/leads", leadsRouter);
apiRouter.use("/seo", seoRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/founders", foundersRouter);
apiRouter.use("/clients", clientsRouter);
apiRouter.use("/reviews", reviewsRouter);
apiRouter.use("/about", aboutRouter);
apiRouter.use("/admin", adminRouter);
