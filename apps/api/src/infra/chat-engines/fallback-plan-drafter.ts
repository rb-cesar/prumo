import { parsePlanDraft } from "../../schemas/plan-draft.schema.ts";
import type { PlanDrafter, PlanDraftRequest, PlanDraftResult } from "./plan-drafter.ts";

/** Tenta a IA e usa as regras se ela falhar, demorar ou responder fora do formato. */
export class FallbackPlanDrafter implements PlanDrafter {
  private readonly preferred: PlanDrafter;
  private readonly fallback: PlanDrafter;

  constructor(preferred: PlanDrafter, fallback: PlanDrafter) {
    this.preferred = preferred;
    this.fallback = fallback;
  }

  async draftPlan(request: PlanDraftRequest): Promise<PlanDraftResult> {
    try {
      const result = await this.preferred.draftPlan(request);
      if (parsePlanDraft(result.response) !== null) return result;
      console.error("A IA respondeu fora do formato; usando as regras.");
    } catch (error) {
      console.error(error);
    }
    return this.fallback.draftPlan(request);
  }
}
