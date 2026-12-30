import {
  answerStepsRequestSchema,
  createFlowRequestSchema,
  createPlannedFlowRequestSchema,
  deliveredNoticesRequestSchema,
  editFlowRequestSchema,
  flowActivityRequestSchema,
  flowAddressSchema,
  rehearseFlowRequestSchema,
  runFlowRequestSchema,
} from "@prumo/shared/schemas/flow.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { AutomationService } from "../services/automation.service.ts";
import type { FlowService } from "../services/flow.service.ts";
import type { FlowHistoryService } from "../services/flow-history.service.ts";
import type { FlowNoticeService } from "../services/flow-notice.service.ts";
import type { FlowPlanService } from "../services/flow-plan.service.ts";

const factory = createFactory();

type FlowServices = {
  flowService: FlowService;
  flowPlanService: FlowPlanService;
  flowHistoryService: FlowHistoryService;
  flowNoticeService: FlowNoticeService;
  automationService: AutomationService;
};

export class FlowController {
  private readonly services: FlowServices;

  constructor(services: FlowServices) {
    this.services = services;
  }

  readonly list = factory.createHandlers(async (context) =>
    context.json(await this.services.flowService.list(), 200),
  );

  readonly create = factory.createHandlers(
    validateRequest("json", createFlowRequestSchema),
    async (context) => {
      await this.services.flowService.create(context.req.valid("json"));
      return context.body(null, 201);
    },
  );

  readonly createFromPlan = factory.createHandlers(
    validateRequest("json", createPlannedFlowRequestSchema),
    async (context) => {
      await this.services.flowPlanService.create(context.req.valid("json"));
      return context.body(null, 201);
    },
  );

  readonly edit = factory.createHandlers(
    validateRequest("param", flowAddressSchema),
    validateRequest("json", editFlowRequestSchema),
    async (context) => {
      const { flowId } = context.req.valid("param");
      await this.services.flowService.edit(flowId, context.req.valid("json"));
      return context.body(null, 204);
    },
  );

  readonly changeActivity = factory.createHandlers(
    validateRequest("param", flowAddressSchema),
    validateRequest("json", flowActivityRequestSchema),
    async (context) => {
      const { flowId } = context.req.valid("param");
      const { flowService } = this.services;
      const { isOn } = context.req.valid("json");
      await (isOn ? flowService.turnOn(flowId) : flowService.turnOff(flowId));
      return context.body(null, 204);
    },
  );

  readonly run = factory.createHandlers(
    validateRequest("param", flowAddressSchema),
    validateRequest("json", runFlowRequestSchema),
    async (context) => {
      const { flowId } = context.req.valid("param");
      await this.services.automationService.runNow(flowId, context.req.valid("json"));
      return context.body(null, 204);
    },
  );

  readonly remove = factory.createHandlers(
    validateRequest("param", flowAddressSchema),
    async (context) => {
      await this.services.flowService.remove(context.req.valid("param").flowId);
      return context.body(null, 204);
    },
  );

  readonly rehearse = factory.createHandlers(
    validateRequest("json", rehearseFlowRequestSchema),
    async (context) =>
      context.json(
        await this.services.flowService.rehearse(context.req.valid("json").diagram),
        200,
      ),
  );

  readonly listRuns = factory.createHandlers(async (context) =>
    context.json(await this.services.flowHistoryService.list(), 200),
  );

  readonly answerSteps = factory.createHandlers(
    validateRequest("json", answerStepsRequestSchema),
    async (context) => {
      const { answer, stepIds } = context.req.valid("json");
      await this.services.automationService.answer(answer, stepIds);
      return context.body(null, 204);
    },
  );

  readonly listNotices = factory.createHandlers(async (context) =>
    context.json(await this.services.flowNoticeService.listUndelivered(), 200),
  );

  readonly markNoticesDelivered = factory.createHandlers(
    validateRequest("json", deliveredNoticesRequestSchema),
    async (context) => {
      await this.services.flowNoticeService.markDelivered(context.req.valid("json").noticeIds);
      return context.body(null, 204);
    },
  );
}
