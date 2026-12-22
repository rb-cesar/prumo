import { Hono } from "hono";
import type { CycleController } from "../controllers/cycle.controller.ts";

export const cycleRoutes = (cycleController: CycleController) =>
  new Hono()
    .post("/cycles/settle", ...cycleController.settle)
    .get("/cycles/current/review", ...cycleController.readReview)
    .put("/cycles/current/review", ...cycleController.saveReview);
