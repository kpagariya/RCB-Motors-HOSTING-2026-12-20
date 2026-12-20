import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { adminCarsRouter } from "./cars.js";
import { adminContentRouter } from "./content.js";
import { adminDashboardRouter } from "./dashboard.js";
import { adminLeadsRouter } from "./leads.js";
import { adminSeoRouter } from "./seo.js";
import { adminSettingsRouter } from "./settings.js";
import { adminUsersRouter } from "./users.js";
import { adminProfileRouter } from "./profile.js";
import { adminAuditRouter } from "./audit.js";

export const adminRouter = Router();

/**
 * Authentication is enforced here so every /api/admin/* router is protected
 * by default. Individual routers add requireRole(...) as needed.
 */
adminRouter.use(requireAuth);

adminRouter.use("/users", adminUsersRouter);
adminRouter.use("/cars", adminCarsRouter);
adminRouter.use("/leads", adminLeadsRouter);
adminRouter.use("/dashboard", adminDashboardRouter);
adminRouter.use("/content", adminContentRouter);
adminRouter.use("/settings", adminSettingsRouter);
adminRouter.use("/seo", adminSeoRouter);
adminRouter.use("/audit-log", adminAuditRouter);
adminRouter.use("/", adminProfileRouter);
