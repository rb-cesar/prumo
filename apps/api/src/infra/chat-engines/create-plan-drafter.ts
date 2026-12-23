import { FallbackPlanDrafter } from "./fallback-plan-drafter.ts";
import { LlamaServerEngine } from "./llama-server-engine.ts";
import { ModelPlanDrafter } from "./model-plan-drafter.ts";
import type { PlanDrafter } from "./plan-drafter.ts";
import { RulesPlanDrafter } from "./rules-plan-drafter.ts";

export type AiSettings = { url: string; apiKey: string | null; timeoutInMs: number };

/** Sem IA configurada, o chat usa só as regras. */
export function createPlanDrafter(ai: AiSettings | null): PlanDrafter {
  const rules = new RulesPlanDrafter();
  if (ai === null) return rules;
  const engine = new LlamaServerEngine({
    baseUrl: ai.url,
    apiKey: ai.apiKey,
    timeoutInMs: ai.timeoutInMs,
  });
  return new FallbackPlanDrafter(new ModelPlanDrafter(engine), rules);
}
