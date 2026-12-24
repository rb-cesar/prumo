import { FallbackPlanDrafter } from "./fallback-plan-drafter.ts";
import { type FetchLike, LlamaServerEngine } from "./llama-server-engine.ts";
import { ModelPlanDrafter } from "./model-plan-drafter.ts";
import type { PlanDrafter } from "./plan-drafter.ts";
import { RulesPlanDrafter } from "./rules-plan-drafter.ts";

export type AiSettings = {
  url: string;
  apiKey: string | null;
  timeoutInMs: number;
  /** Só quando a IA não está na internet comum: no Cloudflare, é o `fetch` do túnel. */
  fetchFn?: FetchLike;
};

/** Sem IA configurada, o chat usa só as regras. */
export function createPlanDrafter(ai: AiSettings | null): PlanDrafter {
  const rules = new RulesPlanDrafter();
  if (ai === null) return rules;
  const engine = new LlamaServerEngine({
    baseUrl: ai.url,
    apiKey: ai.apiKey,
    timeoutInMs: ai.timeoutInMs,
    fetchFn: ai.fetchFn,
  });
  return new FallbackPlanDrafter(new ModelPlanDrafter(engine), rules);
}
