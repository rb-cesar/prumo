/*
 * O motor do chat nos testes: fica no lugar do que a fábrica escolheria (ver `setup.ts`) e responde
 * com as regras, a não ser que o teste peça outra coisa.
 */

import { FakePlanDrafter } from "@/infra/chat-engines/fake-plan-drafter";
import type { PlanDrafter, PlanDraftRequest } from "@/infra/chat-engines/plan-drafter";
import { RulesPlanDrafter } from "@/infra/chat-engines/rules-plan-drafter";

class TestPlanDrafter implements PlanDrafter {
  private current: PlanDrafter = new RulesPlanDrafter();

  get engine() {
    return this.current.engine;
  }

  draftPlan(request: PlanDraftRequest): Promise<unknown> {
    return this.current.draftPlan(request);
  }

  use(drafter: PlanDrafter): void {
    this.current = drafter;
  }

  reset(): void {
    this.current = new RulesPlanDrafter();
  }
}

export const testPlanDrafter = new TestPlanDrafter();

/** O motor passa a devolver sempre isto. O que ele receber fica em `requests`. */
export function answerWith(response?: unknown): FakePlanDrafter {
  const drafter = new FakePlanDrafter(response);
  testPlanDrafter.use(drafter);
  return drafter;
}

/** O app se comporta como com o modelo treinado; as respostas continuam vindo das regras. */
export function useTrainedModel(): void {
  const rules = new RulesPlanDrafter();
  testPlanDrafter.use({
    engine: "trained-model",
    draftPlan: (request) => rules.draftPlan(request),
  });
}

/** O modelo treinado falha com este motivo. */
export function breakTrainedModel(reason: string): void {
  testPlanDrafter.use({
    engine: "trained-model",
    draftPlan: async () => {
      throw new Error(reason);
    },
  });
}

/** O modelo treinado começa a ler e não termina. */
export function neverAnswer(): void {
  testPlanDrafter.use({ engine: "trained-model", draftPlan: () => new Promise(() => {}) });
}
