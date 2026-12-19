import { Hono } from "hono";
import type { TransactionController } from "../controllers/transaction.controller.ts";

export const transactionRoutes = (transactionController: TransactionController) =>
  new Hono()
    .post("/transactions", ...transactionController.create)
    .delete("/transactions/:transactionId", ...transactionController.remove);
