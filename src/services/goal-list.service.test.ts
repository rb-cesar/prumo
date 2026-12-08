import { describe, expect, it } from "vitest";
import type { Goal, GoalHorizon } from "../schemas/goal.schema";
import { newTransactionSchema, type Transaction } from "../schemas/transaction.schema";
import { GoalListService } from "./goal-list.service";

const today = "2026-11-13";
const service = new GoalListService();

function goalDueIn(id: string, daysFromToday: number, targetInCents = 500000): Goal {
  const due = new Date(Date.UTC(2026, 10, 13 + daysFromToday)).toISOString().slice(0, 10);
  return { id, title: `Meta ${id}`, targetInCents, initialSavedInCents: 0, dueDate: due };
}

function contribution(goalId: string, amountInCents: number) {
  return newTransactionSchema.parse({
    id: `tx-${goalId}`,
    kind: "saving",
    amountInCents,
    date: today,
    description: "Aporte",
    goalId,
  });
}

const goalsOf = (goals: Goal[], horizon: GoalHorizon, transactions: Transaction[] = []) =>
  service.boardOf(goals, transactions, today, horizon).goals;

const idsOf = (goals: Goal[], horizon: GoalHorizon) =>
  goalsOf(goals, horizon).map((summary) => summary.goal.id);

describe("GoalListService.boardOf: abas e ordem (BR-M06)", () => {
  it("separa curto prazo (até 90 dias) e longo prazo (mais que isso)", () => {
    const goals = [goalDueIn("a", 90), goalDueIn("b", 91), goalDueIn("c", 10)];

    expect(idsOf(goals, "short")).toEqual(["c", "a"]);
    expect(idsOf(goals, "long")).toEqual(["b"]);
  });

  it("ordena pelo prazo mais próximo, mesmo se a meta já venceu", () => {
    const goals = [goalDueIn("late", 40), goalDueIn("soon", 5), goalDueIn("overdue", -2)];

    expect(idsOf(goals, "short")).toEqual(["overdue", "soon", "late"]);
  });

  it("abre no curto prazo, e no longo só se for a única aba com metas", () => {
    const openedOn = (goals: Goal[]) => service.boardOf(goals, [], today, null).horizon;

    expect([
      openedOn([goalDueIn("a", 200)]),
      openedOn([goalDueIn("a", 200), goalDueIn("b", 20)]),
      openedOn([]),
    ]).toEqual(["long", "short", "short"]);
  });
});

describe("GoalListService.boardOf: o que se sabe de cada meta", () => {
  it("junta o guardado, os dias que faltam e o ritmo necessário", () => {
    const goals = [goalDueIn("trip", 30, 100000)];

    expect(goalsOf(goals, "short", [contribution("trip", 30000)])[0]).toMatchObject({
      savedInCents: 30000,
      ratio: 0.3,
      isCompleted: false,
      daysLeft: 30,
      pace: { period: "week", amountInCents: 16400 },
    });
  });

  it("meta concluída não tem ritmo", () => {
    const goals = [goalDueIn("trip", 30, 100000)];

    expect(goalsOf(goals, "short", [contribution("trip", 100000)])[0]).toMatchObject({
      ratio: 1,
      isCompleted: true,
      pace: null,
    });
  });
});

describe("GoalListService.focusOf (BR-M08)", () => {
  const finished = (goal: Goal): Goal => ({ ...goal, initialSavedInCents: goal.targetInCents });
  const focusedId = (goals: Goal[]) => {
    const focus = service.focusOf(goals, [], today);
    return focus.status === "in-focus" ? focus.goal.goal.id : focus.status;
  };

  it("sem nenhuma meta, diz que não há metas", () => {
    expect(focusedId([])).toBe("no-goals");
  });

  it("escolhe a não concluída com o prazo mais próximo, mesmo vencida", () => {
    expect(focusedId([goalDueIn("far", 200), goalDueIn("near", 30)])).toBe("near");
    expect(focusedId([goalDueIn("open", 100), goalDueIn("late", -10)])).toBe("late");
    expect(focusedId([finished(goalDueIn("done", 5)), goalDueIn("open", 100)])).toBe("open");
  });

  it("com todas concluídas, avisa", () => {
    expect(focusedId([finished(goalDueIn("done", 5))])).toBe("all-completed");
  });
});
