import { Hono } from "hono";
import type { ActivityController } from "../controllers/activity.controller.ts";

export const activityRoutes = (activityController: ActivityController) =>
  new Hono().get("/activity", ...activityController.read);
