import { saveCycleReviewRequestSchema } from "@prumo/shared/schemas/cycle.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { CycleReviewService } from "../services/cycle-review.service.ts";
import type { CycleSettlementService } from "../services/cycle-settlement.service.ts";

const factory = createFactory();

/** O que o app pede sobre os ciclos. */
export class CycleController {
  private readonly cycleSettlementService: CycleSettlementService;
  private readonly cycleReviewService: CycleReviewService;

  constructor(
    cycleSettlementService: CycleSettlementService,
    cycleReviewService: CycleReviewService,
  ) {
    this.cycleSettlementService = cycleSettlementService;
    this.cycleReviewService = cycleReviewService;
  }

  /** O app pede ao abrir, antes de ler as tarefas: um `GET` não grava. */
  readonly settle = factory.createHandlers(async (context) => {
    await this.cycleSettlementService.settle();
    return context.body(null, 204);
  });

  readonly readReview = factory.createHandlers(async (context) =>
    context.json(await this.cycleReviewService.current(), 200),
  );

  readonly saveReview = factory.createHandlers(
    validateRequest("json", saveCycleReviewRequestSchema),
    async (context) => {
      await this.cycleReviewService.saveCurrent(context.req.valid("json"));
      return context.body(null, 204);
    },
  );
}
