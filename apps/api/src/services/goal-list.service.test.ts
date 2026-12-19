import { addDays } from "@prumo/shared/helpers/iso-date";
import type { Goal } from "@prumo/shared/schemas/goal.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import { describe, expect, it } from "vitest";
import { contributionTo, today, trip } from "../tests/goals.ts";
import { GoalListService } from "./goal-list.service.ts";
import { GoalProgressService } from "./goal-progress.service.ts";
import { RequiredPaceService } from "./required-pace.service.ts";

const service = new GoalListService(new GoalProgressService(), new RequiredPaceService());

const listOf = (goals: Goal[], contributions: Transaction[] = []) =>
  service.listOf(goals, contributions, today);

/** Uma meta de R$ 1.000,00, sem nada guardado, com o prazo a tantos dias de hoje. */
const goalDueIn = (title: string, daysFromToday: number): Goal => ({
  id: crypto.randomUUID(),
  title,
  targetInCents: 100000,
  initialSavedInCents: 0,
  dueDate: addDays(today, daysFromToday),
});
const finished = (goal: Goal): Goal => ({ ...goal, initialSavedInCents: goal.targetInCents });

describe("GoalListService: abas e ordem (BR-M06)", () => {
  it("separa curto prazo (até 90 dias) e longo prazo (mais que isso)", () => {
    const { goals } = listOf([goalDueIn("a", 90), goalDueIn("b", 91), goalDueIn("c", 10)]);

    expect(goals.map(({ title, horizon }) => [title, horizon])).toEqual([
      ["c", "short"],
      ["a", "short"],
      ["b", "long"],
    ]);
  });

  it("ordena pelo prazo mais próximo, mesmo se a meta já venceu, e desempata pelo nome", () => {
    const { goals } = listOf([
      goalDueIn("tarde", 40),
      goalDueIn("ônibus", 5),
      goalDueIn("mala", 5),
      goalDueIn("vencida", -2),
    ]);

    expect(goals.map((goal) => goal.title)).toEqual(["vencida", "mala", "ônibus", "tarde"]);
  });

  it("abre no curto prazo, e no longo só se for a única aba com metas", () => {
    const openedOn = (goals: Goal[]) => listOf(goals).initialHorizon;

    expect(openedOn([goalDueIn("a", 200)])).toBe("long");
    expect(openedOn([goalDueIn("a", 200), goalDueIn("b", 20)])).toBe("short");
    expect(openedOn([])).toBe("short");
  });
});

describe("GoalListService: o que se sabe de cada meta", () => {
  it("junta o guardado, os dias que faltam e o ritmo necessário", () => {
    const goal = goalDueIn("viagem", 30);

    expect(listOf([goal], [contributionTo(goal.id, 30000)])).toEqual({
      today,
      initialHorizon: "short",
      focus: { status: "in-focus", goal: expect.objectContaining({ id: goal.id }) },
      goals: [
        {
          id: goal.id,
          title: "viagem",
          targetInCents: 100000,
          dueDate: "2026-12-13",
          savedInCents: 30000,
          isCompleted: false,
          ratio: 0.3,
          horizon: "short",
          daysLeft: 30,
          pace: { period: "week", amountInCents: 16400 },
        },
      ],
    });
  });

  it("os dias que faltam são negativos quando o prazo já venceu", () => {
    expect(listOf([goalDueIn("a", -3)]).goals[0]?.daysLeft).toBe(-3);
    expect(listOf([goalDueIn("a", 0)]).goals[0]?.daysLeft).toBe(0);
  });

  it("meta concluída não tem ritmo", () => {
    expect(listOf([finished(trip)]).goals[0]).toMatchObject({ isCompleted: true, pace: null });
  });
});

describe("GoalListService: a meta em foco (BR-M08)", () => {
  const focusOf = (goals: Goal[]) => {
    const { focus } = listOf(goals);
    return focus.status === "in-focus" ? focus.goal.title : focus.status;
  };

  it("sem nenhuma meta, diz que não há metas", () => {
    expect(focusOf([])).toBe("no-goals");
  });

  it("escolhe a não concluída com o prazo mais próximo, mesmo vencida", () => {
    expect(focusOf([goalDueIn("longe", 200), goalDueIn("perto", 30)])).toBe("perto");
    expect(focusOf([goalDueIn("aberta", 100), goalDueIn("vencida", -10)])).toBe("vencida");
    expect(focusOf([finished(goalDueIn("feita", 5)), goalDueIn("aberta", 100)])).toBe("aberta");
  });

  it("com todas concluídas, avisa", () => {
    expect(focusOf([finished(goalDueIn("feita", 5))])).toBe("all-completed");
  });
});
