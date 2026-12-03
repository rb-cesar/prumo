import type { PlanDrafter, PlanDraftRequest } from "./plan-drafter";

/** Para os testes: devolve sempre a mesma resposta (inclusive uma ruim) e guarda o que recebeu. */
export class FakePlanDrafter implements PlanDrafter {
  readonly engine = "rules";
  readonly requests: PlanDraftRequest[] = [];
  private readonly response: unknown;

  constructor(response: unknown = { items: [] }) {
    this.response = response;
  }

  async draftPlan(request: PlanDraftRequest): Promise<unknown> {
    this.requests.push(request);
    return this.response;
  }
}
