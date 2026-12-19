import { Hono } from "hono";
import type { GoalController } from "../controllers/goal.controller.ts";

export const goalRoutes = (goalController: GoalController) =>
  new Hono()
    .get("/goals", ...goalController.list)
    .post("/goals", ...goalController.create)
    .post("/goals/:goalId/contributions", ...goalController.contribute)
    .delete("/goals/:goalId", ...goalController.remove);
