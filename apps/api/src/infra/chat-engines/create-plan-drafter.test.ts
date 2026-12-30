import { describe, expect, it, vi } from "vitest";
import { createPlanDrafter } from "./create-plan-drafter.ts";

describe("createPlanDrafter", () => {
  it("chama a IA pelo fetch de quem hospeda, como o túnel do Cloudflare", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchFn = vi.fn(async () => new Response("", { status: 502 }));
    const drafter = createPlanDrafter({
      url: "http://localhost:8080",
      apiKey: null,
      timeoutInMs: 1000,
      fetchFn,
    });

    const { engine } = await drafter.draftPlan({
      phrase: "gastei 10 no mercado",
      today: "2026-12-23",
      envelopeNames: ["Mercado"],
    });

    expect(fetchFn).toHaveBeenCalledWith("http://localhost:8080/completion", expect.anything());
    expect(engine).toBe("rules");
  });
});
