import { describe, expect, it } from "vitest";
import { RequiredPaceService } from "../../../../services/required-pace.service";
import { PaceText } from "./required-pace-text";

const textFor = (remainingInCents: number, daysLeft: number) =>
  new PaceText(new RequiredPaceService().suggestionFor(remainingInCents, daysLeft)).toText();

describe("PaceText (BR-M04)", () => {
  it.each([
    [30000, 30, "R$ 70 por semana"],
    [20000, 0, "R$ 200 por semana"],
    [20000, -5, "R$ 200 por semana"],
    [30000, 3, "R$ 300 por semana"],
    [100, 59, "R$ 1 por semana"],
  ])("falta %s centavos e prazo em %s dias: %s", (remaining, days, text) => {
    expect(textFor(remaining, days)).toBe(text);
  });

  it.each([
    [1200000, 60, "R$ 6.000 por mês"],
    [1000000, 304, "R$ 1.000 por mês"],
    [1200000, 365, "R$ 924 por mês"],
    [500000, 61, "R$ 1.667 por mês"],
  ])("falta %s centavos e prazo em %s dias: %s", (remaining, days, text) => {
    expect(textFor(remaining, days)).toBe(text);
  });

  it("não mostra ritmo quando não falta nada", () => {
    expect(textFor(0, 100)).toBeNull();
  });

  it("arredonda para cima em reais inteiros, nunca para menos", () => {
    expect(textFor(10001, 7)).toBe("R$ 101 por semana");
  });
});
