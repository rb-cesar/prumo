import { describe, expect, it } from "vitest";
import type { GoalSummary } from "@/controllers/goal.controller";
import { focusGoalView } from "./focus-goal";

const summary: GoalSummary = {
  goal: {
    id: "trip",
    title: "Meta trip",
    targetInCents: 100000,
    initialSavedInCents: 0,
    dueDate: "2026-12-13",
  },
  savedInCents: 25000,
  remainingInCents: 75000,
  isCompleted: false,
  ratio: 0.25,
  daysLeft: 30,
  pace: null,
};

describe("focusGoalView (BR-M08)", () => {
  it("sem nenhuma meta ou com todas concluídas, repassa o aviso", () => {
    expect(focusGoalView({ status: "no-goals" })).toEqual({ status: "no-goals" });
    expect(focusGoalView({ status: "all-completed" })).toEqual({ status: "all-completed" });
  });

  it("mostra o progresso com os aportes e o prazo", () => {
    expect(focusGoalView({ status: "in-focus", goal: summary })).toEqual({
      status: "in-focus",
      title: "Meta trip",
      percentText: "25%",
      ratio: 0.25,
      savedText: "R$ 250,00 de R$ 1.000,00",
      timeLeftText: "faltam 30 dias",
    });
  });

  it("uma meta vencida diz que o prazo venceu", () => {
    const view = focusGoalView({ status: "in-focus", goal: { ...summary, daysLeft: -3 } });

    expect(view).toMatchObject({ timeLeftText: "prazo vencido" });
  });
});
