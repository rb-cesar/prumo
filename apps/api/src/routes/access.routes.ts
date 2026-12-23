import { Hono } from "hono";
import type { AccessController } from "../controllers/access.controller.ts";

export const accessRoutes = (accessController: AccessController) =>
  new Hono().get("/access", ...accessController.check);
