import type { CreatePlannedFlowRequest, FlowRefusal } from "@prumo/shared/schemas/flow.schema";
import { ValidationError } from "../helpers/application-error.ts";
import type { FlowService } from "./flow.service.ts";
import type { PlanBuilderService } from "./plan-builder.service.ts";

/** O plano que a pessoa aceitou vira um fluxo: inteiro ou nada. */
export class FlowPlanService {
  private readonly builder: PlanBuilderService;
  private readonly flows: FlowService;

  constructor(builder: PlanBuilderService, flows: FlowService) {
    this.builder = builder;
    this.flows = flows;
  }

  /** Confere de novo: entre o plano e o toque, uma agenda pode ter sumido. */
  async create({ id, plan, isOn }: CreatePlannedFlowRequest): Promise<void> {
    const built = await this.builder.build(plan);
    if (!built.ok) throw new ValidationError<FlowRefusal>("plan-outdated");
    await this.flows.create({ id, name: plan.name }, built.diagram);
    if (isOn) await this.flows.turnOn(id);
  }
}
