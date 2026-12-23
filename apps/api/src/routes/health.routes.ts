import { Hono } from "hono";
import type { HealthController } from "../controllers/health.controller.ts";

export const healthRoutes = (healthController: HealthController) =>
  new Hono().get("/health", ...healthController.check);
