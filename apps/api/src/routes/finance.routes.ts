import { Hono } from "hono";
import type { FinanceController } from "../controllers/finance.controller.ts";

export const financeRoutes = (financeController: FinanceController) =>
  new Hono()
    .get("/finances", ...financeController.read)
    .put("/opening-balance", ...financeController.saveOpeningBalance);
