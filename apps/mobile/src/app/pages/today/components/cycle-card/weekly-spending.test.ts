import { describe, expect, it } from "vitest";
import { weeklySpendingView } from "./weekly-spending";

describe("weeklySpendingView (BR-H07)", () => {
  it("mostra o gasto e o plano da semana em reais inteiros", () => {
    const view = weeklySpendingView({
      spentInCents: 30000,
      planInCents: 35000,
      fillRatio: 300 / 350,
      tone: "near",
    });

    expect(view).toEqual({
      spentText: "R$ 300",
      planText: "R$ 350",
      fillRatio: 300 / 350,
      tone: "near",
    });
  });
});
