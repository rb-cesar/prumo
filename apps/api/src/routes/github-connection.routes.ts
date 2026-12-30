import { Hono } from "hono";
import type { GitHubConnectionController } from "../controllers/github-connection.controller.ts";

export const gitHubConnectionRoutes = (controller: GitHubConnectionController) =>
  new Hono()
    .get("/connections/github", ...controller.show)
    .get("/connections/github/repositories", ...controller.repositories)
    .put("/connections/github", ...controller.connect)
    .delete("/connections/github", ...controller.remove);
