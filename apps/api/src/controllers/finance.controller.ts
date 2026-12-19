import { openingBalanceRequestSchema } from "@prumo/shared/schemas/finance.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { FinanceService } from "../services/finance.service.ts";

const factory = createFactory();

/** O que o app pede sobre as finanças como um todo. */
export class FinanceController {
  private readonly financeService: FinanceService;

  constructor(financeService: FinanceService) {
    this.financeService = financeService;
  }

  readonly read = factory.createHandlers(async (context) =>
    context.json(await this.financeService.read(), 200),
  );

  readonly saveOpeningBalance = factory.createHandlers(
    validateRequest("json", openingBalanceRequestSchema),
    async (context) => {
      await this.financeService.saveOpeningBalance(context.req.valid("json").amountInCents);
      return context.body(null, 204);
    },
  );
}
