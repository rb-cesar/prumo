import {
  createMilestoneRequestSchema,
  editMilestoneRequestSchema,
  milestoneAddressSchema,
  milestoneStatusRequestSchema,
} from "@prumo/shared/schemas/milestone.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { MilestoneService } from "../services/milestone.service.ts";

const factory = createFactory();

export class MilestoneController {
  private readonly milestoneService: MilestoneService;

  constructor(milestoneService: MilestoneService) {
    this.milestoneService = milestoneService;
  }

  readonly list = factory.createHandlers(async (context) =>
    context.json(await this.milestoneService.list(), 200),
  );

  readonly create = factory.createHandlers(
    validateRequest("json", createMilestoneRequestSchema),
    async (context) => {
      await this.milestoneService.create(context.req.valid("json"));
      return context.body(null, 201);
    },
  );

  readonly edit = factory.createHandlers(
    validateRequest("param", milestoneAddressSchema),
    validateRequest("json", editMilestoneRequestSchema),
    async (context) => {
      const { milestoneId } = context.req.valid("param");
      await this.milestoneService.edit(milestoneId, context.req.valid("json"));
      return context.body(null, 204);
    },
  );

  readonly changeStatus = factory.createHandlers(
    validateRequest("param", milestoneAddressSchema),
    validateRequest("json", milestoneStatusRequestSchema),
    async (context) => {
      const { milestoneId } = context.req.valid("param");
      await this.milestoneService.changeStatus(milestoneId, context.req.valid("json").status);
      return context.body(null, 204);
    },
  );

  readonly remove = factory.createHandlers(
    validateRequest("param", milestoneAddressSchema),
    async (context) => {
      await this.milestoneService.remove(context.req.valid("param").milestoneId);
      return context.body(null, 204);
    },
  );
}
