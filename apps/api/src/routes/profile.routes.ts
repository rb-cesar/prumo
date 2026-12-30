import { Hono } from "hono";
import type { ProfileController } from "../controllers/profile.controller.ts";

export const profileRoutes = (profileController: ProfileController) =>
  new Hono().get("/profile", ...profileController.show).put("/profile", ...profileController.save);
