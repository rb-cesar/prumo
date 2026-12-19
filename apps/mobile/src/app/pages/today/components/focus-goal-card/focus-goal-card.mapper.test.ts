import { describe, expect, it } from "vitest";
import { trip } from "@/tests/goals";
import { focusGoalCardMapper } from "./focus-goal-card.mapper";

describe("focusGoalCardMapper (BR-M08)", () => {
  it("sem nenhuma meta ou com todas concluídas, repassa o aviso", () => {
    expect(focusGoalCardMapper.toView({ status: "no-goals" })).toEqual({ status: "no-goals" });
    expect(focusGoalCardMapper.toView({ status: "all-completed" })).toEqual({
      status: "all-completed",
    });
  });

  it("mostra o progresso e o prazo da meta em foco", () => {
    expect(focusGoalCardMapper.toView({ status: "in-focus", goal: trip })).toEqual({
      status: "in-focus",
      title: "Viagem de julho",
      percentText: "36%",
      ratio: 0.36,
      savedText: "R$ 1.800,00 de R$ 5.000,00",
      timeLeftText: "faltam 8 meses",
    });
  });
});
