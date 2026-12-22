import { Hono } from "hono";
import type { HistoryController } from "../controllers/history.controller.ts";

export const historyRoutes = (historyController: HistoryController) =>
  new Hono().get("/history", ...historyController.read);
