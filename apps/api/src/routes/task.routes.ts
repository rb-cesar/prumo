import { Hono } from "hono";
import type { TaskController } from "../controllers/task.controller.ts";

export const taskRoutes = (taskController: TaskController) =>
  new Hono()
    .get("/tasks", ...taskController.list)
    .post("/tasks", ...taskController.create)
    .patch("/tasks/:taskId", ...taskController.edit)
    .put("/tasks/:taskId/status", ...taskController.changeStatus)
    .get("/tasks/:taskId/events", ...taskController.listEvents)
    .delete("/tasks/:taskId", ...taskController.remove);
