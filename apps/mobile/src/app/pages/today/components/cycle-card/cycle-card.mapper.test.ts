import { describe, expect, it } from "vitest";
import { cycle } from "@/tests/tasks";
import { cycleCardMapper } from "./cycle-card.mapper";

const week = {
  spentInCents: 30000,
  planInCents: 35000,
  fillRatio: 300 / 350,
  tone: "near",
} as const;
const progress = { ...cycle, plannedCount: 2, doneCount: 1, doneRatio: 0.5 };

describe("cycleCardMapper", () => {
  it("mostra as concluídas, a porcentagem e quando o ciclo termina", () => {
    expect(cycleCardMapper.toView(progress, week, false)).toEqual({
      cycleLabel: "8 a 14 nov",
      endsText: "termina em 1 dia",
      summaryText: "1 de 2",
      doneRatio: 0.5,
      donePercentText: "50",
      weeklySpending: {
        spentText: "R$ 300",
        planText: "R$ 350",
        fillRatio: 300 / 350,
        tone: "near",
      },
      isReviewed: false,
    });
  });

  it.each([
    [6, "termina em 6 dias"],
    [0, "termina hoje"],
  ])("faltando %i dias, diz '%s'", (daysLeft, expectedText) => {
    expect(cycleCardMapper.toView({ ...progress, daysLeft }, week, false).endsText).toBe(
      expectedText,
    );
  });
});
