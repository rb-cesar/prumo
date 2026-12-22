import { historyQuerySchema } from "@prumo/shared/schemas/history.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { HistoryService } from "../services/history.service.ts";

const factory = createFactory();

export class HistoryController {
  private readonly historyService: HistoryService;

  constructor(historyService: HistoryService) {
    this.historyService = historyService;
  }

  readonly read = factory.createHandlers(
    validateRequest("query", historyQuerySchema),
    async (context) => {
      const { timelineLimit } = context.req.valid("query");
      return context.json(await this.historyService.read(Number(timelineLimit)), 200);
    },
  );
}
