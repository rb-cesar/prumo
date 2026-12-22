import { Hono } from "hono";
import type { TaskController } from "../controllers/task.controller.ts";

export const taskRoutes = (taskController: TaskController) =>
  new Hono()
    .get("/tasks", ...taskController.list)
    .post("/tasks", ...taskController.create)
    .get("/tasks/:taskId/completion", ...taskController.readCompletion)
    .put("/tasks/:taskId/stage", ...taskController.changeStage)
    .put("/tasks/:taskId/placement", ...taskController.place)
    .delete("/tasks/:taskId", ...taskController.remove);
