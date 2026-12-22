import { Hono } from "hono";
import type { MilestoneController } from "../controllers/milestone.controller.ts";

export const milestoneRoutes = (milestoneController: MilestoneController) =>
  new Hono()
    .get("/milestones", ...milestoneController.list)
    .post("/milestones", ...milestoneController.create)
    .patch("/milestones/:milestoneId", ...milestoneController.edit)
    .put("/milestones/:milestoneId/status", ...milestoneController.changeStatus)
    .delete("/milestones/:milestoneId", ...milestoneController.remove);
