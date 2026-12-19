import { describe, expect, it } from "vitest";
import { cycleProgressView } from "./cycle-progress";

const progress = {
  label: "8 a 14 nov",
  daysLeft: 1,
  plannedCount: 2,
  doneCount: 1,
  doneRatio: 0.5,
};

describe("cycleProgressView", () => {
  it("mostra as concluídas, a porcentagem e quando o ciclo termina", () => {
    expect(cycleProgressView(progress)).toEqual({
      cycleLabel: "8 a 14 nov",
      endsText: "termina em 1 dia",
      summaryText: "1 de 2",
      doneRatio: 0.5,
      donePercentText: "50",
    });
  });

  it.each([
    [6, "termina em 6 dias"],
    [0, "termina hoje"],
  ])("faltando %i dias, diz '%s'", (daysLeft, expectedText) => {
    expect(cycleProgressView({ ...progress, daysLeft }).endsText).toBe(expectedText);
  });
});
