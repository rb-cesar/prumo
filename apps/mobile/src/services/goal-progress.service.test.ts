import { describe, expect, it } from "vitest";
import type { Goal } from "../schemas/goal.schema";
import { newTransactionSchema, type Transaction } from "../schemas/transaction.schema";
import { GoalProgressService } from "./goal-progress.service";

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

const progressOf = (goal: Goal, transactions: Transaction[]) =>
  new GoalProgressService().of(goal, transactions);

describe("GoalProgressService: guardado (BR-M02)", () => {
  it("soma o valor inicial e os aportes desta meta, e ignora os de outras", () => {
    const goal = goalDueIn(100, { initialSavedInCents: 180000 });

    const progress = progressOf(goal, [
      contribution(10000),
      contribution(5000),
      contribution(99999, "other-goal"),
      contribution(77777, null),
    ]);

    expect(progress.savedInCents).toBe(195000);
  });

  it("não conta gasto nem entrada, mesmo que apontem para a meta", () => {
    const income = newTransactionSchema.parse({
      id: "tx-in",
      kind: "income",
      amountInCents: 90000,
      date: today,
      description: "Salário",
    });

    expect(progressOf(goalDueIn(100), [income]).savedInCents).toBe(0);
  });

  it("está concluída quando o guardado alcança o alvo, e a falta nunca é negativa", () => {
    const goal = goalDueIn(100);

    const exact = progressOf(goal, [contribution(500000)]);
    const beyond = progressOf(goal, [contribution(600000)]);
    const short = progressOf(goal, [contribution(499999)]);

    expect([exact.isCompleted, beyond.isCompleted, short.isCompleted]).toEqual([true, true, false]);
    expect([exact.remainingInCents, beyond.remainingInCents, short.remainingInCents]).toEqual([
      0, 0, 1,
    ]);
  });

  it("o valor inicial maior que o alvo já conclui a meta", () => {
    const goal = goalDueIn(100, { initialSavedInCents: 800000 });

    expect(progressOf(goal, []).isCompleted).toBe(true);
  });
});

describe("GoalProgressService: proporção e prazo", () => {
  it("a proporção do guardado vai de 0 a 1", () => {
    const goal = goalDueIn(100);

    expect(progressOf(goal, []).ratio).toBe(0);
    expect(progressOf(goal, [contribution(125000)]).ratio).toBe(0.25);
    expect(progressOf(goal, [contribution(900000)]).ratio).toBe(1);
  });

  it("conta os dias até o prazo, negativos quando já venceu", () => {
    const service = new GoalProgressService();

    expect([-3, 0, 304].map((days) => service.daysLeft(goalDueIn(days), today))).toEqual([
      -3, 0, 304,
    ]);
  });
});
