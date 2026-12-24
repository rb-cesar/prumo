import { Hono } from "hono";
import type { ConnectionController } from "../controllers/connection.controller.ts";

/** A volta do Google, que não traz a chave de acesso. */
export const connectionCallbackRoutes = (connectionController: ConnectionController) =>
  new Hono().get("/connections/google/callback", ...connectionController.callback);

export const connectionRoutes = (connectionController: ConnectionController) =>
  new Hono()
    .get("/connections/google", ...connectionController.show)
    .get("/connections/google/calendars", ...connectionController.calendars)
    .get("/connections/google/spreadsheets", ...connectionController.spreadsheets)
    .get(
      "/connections/google/spreadsheets/:spreadsheetId/rows",
      ...connectionController.spreadsheetRows,
    )
    .post("/connections/google/spreadsheets", ...connectionController.addSpreadsheet)
    .post("/connections/google/authorization", ...connectionController.authorize)
    .delete("/connections/google", ...connectionController.remove);
