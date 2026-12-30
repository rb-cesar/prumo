import { Hono } from "hono";
import type { RoutineController } from "../controllers/routine.controller.ts";

export const routineRoutes = (routineController: RoutineController) =>
  new Hono()
    .get("/routine", ...routineController.show)
    .put("/routine", ...routineController.save)
    .post("/routine/run", ...routineController.runNow);
