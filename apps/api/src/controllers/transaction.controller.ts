import {
  createTransactionRequestSchema,
  transactionAddressSchema,
} from "@prumo/shared/schemas/transaction.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { TransactionService } from "../services/transaction.service.ts";

const factory = createFactory();

/** O que o app pede sobre os lançamentos. */
export class TransactionController {
  private readonly transactionService: TransactionService;

  constructor(transactionService: TransactionService) {
    this.transactionService = transactionService;
  }

  readonly create = factory.createHandlers(
    validateRequest("json", createTransactionRequestSchema),
    async (context) => {
      await this.transactionService.create(context.req.valid("json"));
      return context.body(null, 201);
    },
  );

  readonly remove = factory.createHandlers(
    validateRequest("param", transactionAddressSchema),
    async (context) => {
      await this.transactionService.remove(context.req.valid("param").transactionId);
      return context.body(null, 204);
    },
  );
}
