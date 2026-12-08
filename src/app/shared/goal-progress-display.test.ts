import { describe, expect, it } from "vitest";
import type { Goal } from "@/schemas/goal.schema";
import { newTransactionSchema, type Transaction } from "@/schemas/transaction.schema";
import { GoalProgressService } from "@/services/goal-progress.service";
import {
  goalDueText,
  goalPercentText,
  goalSavedText,
  goalTimeLeftText,
} from "./goal-progress-display";

const today = "2026-11-13";

function goalDueIn(daysFromToday: number, overrides: Partial<Goal> = {}): Goal {
  const due = new Date(Date.UTC(2026, 10, 13 + daysFromToday)).toISOString().slice(0, 10);
  return {
    id: "trip",
    title: "Viagem",
    targetInCents: 500000,
    initialSavedInCents: 0,
    dueDate: due,
    ...overrides,
  };
}

function contribution(amountInCents: number, goalId: string | null = "trip") {
  return newTransactionSchema.parse({
    id: `tx-${amountInCents}-${goalId}`,
    kind: "saving",
    amountInCents,
    date: today,
    description: "Aporte",
    goalId,
  });
}

const progressOf = (goal: Goal, transactions: Transaction[] = []) => {
  const service = new GoalProgressService();
  return { ...service.of(goal, transactions), daysLeft: service.daysLeft(goal, today) };
};

describe("textos da meta: guardado", () => {
  it("mostra quanto foi guardado do alvo", () => {
    const goal = goalDueIn(100, { initialSavedInCents: 180000 });

    const progress = progressOf(goal, [contribution(10000), contribution(5000)]);

    expect(goalSavedText(progress)).toBe("R$ 1.950,00 de R$ 5.000,00");
  });

  it("mostra a porcentagem arredondada e limita a 100%", () => {
    const goal = goalDueIn(100);

    expect(goalPercentText(progressOf(goal, [contribution(166667)]))).toBe("33%");
    expect(goalPercentText(progressOf(goal, [contribution(900000)]))).toBe("100%");
    expect(goalPercentText(progressOf(goal))).toBe("0%");
  });
});

describe("textos da meta: prazo (BR-M05)", () => {
  it.each([
    [-3, "prazo vencido"],
    [0, "vence hoje"],
    [1, "faltam 1 dia"],
    [59, "faltam 59 dias"],
    [60, "faltam 2 meses"],
    [304, "faltam 10 meses"],
  ])("com prazo em %s dias diz %s", (days, text) => {
    expect(goalTimeLeftText(progressOf(goalDueIn(days)).daysLeft)).toBe(text);
  });

  it("junta o dia do prazo e o que falta", () => {
    expect(goalDueText(progressOf(goalDueIn(5)), today)).toBe("até qua, 18 nov · faltam 5 dias");
    expect(goalDueText(progressOf(goalDueIn(1)), today)).toBe("até amanhã · faltam 1 dia");
    expect(goalDueText(progressOf(goalDueIn(0)), today)).toBe("vence hoje");
  });
});
