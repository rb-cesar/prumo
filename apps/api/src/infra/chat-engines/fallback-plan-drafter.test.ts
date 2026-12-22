import { describe, expect, it, vi } from "vitest";
import { FallbackPlanDrafter } from "./fallback-plan-drafter.ts";
import type { PlanDrafter } from "./plan-drafter.ts";
import { RulesPlanDrafter } from "./rules-plan-drafter.ts";

const request = { phrase: "paguei 45 no mercado", today: "2026-11-13", envelopeNames: [] };

const model = (draftPlan: PlanDrafter["draftPlan"]) =>
  new FallbackPlanDrafter({ draftPlan }, new RulesPlanDrafter());

describe("FallbackPlanDrafter", () => {
  it("fica com a resposta da IA quando ela vem no formato", async () => {
    const answer = { engine: "trained-model" as const, response: { items: [] } };
    expect(await model(async () => answer).draftPlan(request)).toEqual(answer);
  });

  it("usa as regras quando a IA falha ou responde fora do formato", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = model(async () => {
      throw new Error("demorou");
    });
    const broken = model(async () => ({ engine: "trained-model", response: null }));

    expect((await failing.draftPlan(request)).engine).toBe("rules");
    expect((await broken.draftPlan(request)).engine).toBe("rules");
    vi.restoreAllMocks();
  });
});
