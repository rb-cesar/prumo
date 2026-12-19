import {
  contributeToGoalRequestSchema,
  goalAddressSchema,
  goalSchema,
} from "@prumo/shared/schemas/goal.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { GoalService } from "../services/goal.service.ts";

const factory = createFactory();

/** O que o app pede sobre metas. */
export class GoalController {
  private readonly goalService: GoalService;

  constructor(goalService: GoalService) {
    this.goalService = goalService;
  }

  readonly list = factory.createHandlers(async (context) =>
    context.json(await this.goalService.list(), 200),
  );

  readonly create = factory.createHandlers(validateRequest("json", goalSchema), async (context) => {
    await this.goalService.create(context.req.valid("json"));
    return context.body(null, 201);
  });

  readonly contribute = factory.createHandlers(
    validateRequest("param", goalAddressSchema),
    validateRequest("json", contributeToGoalRequestSchema),
    async (context) => {
      const { goalId } = context.req.valid("param");
      await this.goalService.contribute({ goalId, ...context.req.valid("json") });
      return context.body(null, 201);
    },
  );

  readonly remove = factory.createHandlers(
    validateRequest("param", goalAddressSchema),
    async (context) => {
      await this.goalService.remove(context.req.valid("param").goalId);
      return context.body(null, 204);
    },
  );
}
