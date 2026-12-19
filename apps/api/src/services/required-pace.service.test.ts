import { describe, expect, it } from "vitest";
import { RequiredPaceService } from "./required-pace.service.ts";

const service = new RequiredPaceService();

describe("RequiredPaceService (BR-M04)", () => {
  it.each([
    [30000, 30, 7000],
    [20000, 0, 20000],
    [20000, -5, 20000],
    [30000, 3, 30000],
    [100, 59, 100],
    [10001, 7, 10100],
  ])("falta %s centavos e prazo em %s dias: %s por semana", (remaining, days, amountInCents) => {
    expect(service.suggestionFor(remaining, days)).toEqual({ period: "week", amountInCents });
  });

  it.each([
    [1200000, 60, 600000],
    [1000000, 304, 100000],
    [1200000, 365, 92400],
    [500000, 61, 166700],
  ])("falta %s centavos e prazo em %s dias: %s por mês", (remaining, days, amountInCents) => {
    expect(service.suggestionFor(remaining, days)).toEqual({ period: "month", amountInCents });
  });

  it("não há ritmo quando não falta nada", () => {
    expect(service.suggestionFor(0, 100)).toBeNull();
  });
});
