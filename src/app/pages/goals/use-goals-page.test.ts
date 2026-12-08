import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderHookWithServices } from "@/app/render-with-services.test-helpers";
import { FixedClock } from "@/infra/fixed-clock";
import { InMemoryEnvelopeRepository } from "@/repositories/envelope.repository";
import { type GoalRepository, InMemoryGoalRepository } from "@/repositories/goal.repository";
import { InMemoryOpeningBalanceRepository } from "@/repositories/opening-balance.repository";
import { InMemoryTransactionRepository } from "@/repositories/transaction.repository";
import type { Goal, GoalHorizon } from "@/schemas/goal.schema";
import { newTransactionSchema, type Transaction } from "@/schemas/transaction.schema";
import { EnvelopeService } from "@/services/envelope.service";
import { GoalService } from "@/services/goal.service";
import { OpeningBalanceService } from "@/services/opening-balance.service";
import { RequiredPaceService } from "@/services/required-pace.service";
import { TransactionService } from "@/services/transaction.service";
import { goalsPageView, paceText, useGoalsPage } from "./use-goals-page";

const today = "2026-11-13";

const trip: Goal = {
  id: "trip",
  title: "Viagem de julho",
  targetInCents: 500000,
  initialSavedInCents: 180000,
  dueDate: "2027-06-30",
};
const dentist: Goal = {
  id: "dentist",
  title: "Dentista",
  targetInCents: 80000,
  initialSavedInCents: 0,
  dueDate: "2026-12-20",
};

function renderPageHook(goals: GoalRepository = new InMemoryGoalRepository()) {
  const clock = new FixedClock(today);
  const envelopeRepository = new InMemoryEnvelopeRepository();
  const transactionService = new TransactionService(
    new InMemoryTransactionRepository(),
    envelopeRepository,
    clock,
  );
  return renderHookWithServices(() => useGoalsPage(), {
    goalService: new GoalService(goals, transactionService, clock),
    transactionService,
    envelopeService: new EnvelopeService(envelopeRepository),
    openingBalanceService: new OpeningBalanceService(new InMemoryOpeningBalanceRepository()),
    clock,
  });
}

function createFailingGoalRepository(): GoalRepository {
  const fail = async () => {
    throw new Error("banco indisponível");
  };
  return { list: fail, save: fail, remove: fail };
}

describe("useGoalsPage: os três estados", () => {
  it("começa carregando e depois mostra as metas da aba de curto prazo", async () => {
    const { result } = renderPageHook(new InMemoryGoalRepository([trip, dentist]));

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      horizon: "short",
      cards: [{ id: "dentist", savedText: "R$ 0,00 de R$ 800,00" }],
    });
  });

  it("mostra o erro quando os dados não carregam", async () => {
    const { result } = renderPageHook(createFailingGoalRepository());

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("sem metas, mostra a aba de curto prazo vazia, sem erro", async () => {
    const { result } = renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ horizon: "short", cards: [] });
  });

  it("troca de aba e mostra as metas de longo prazo", async () => {
    const { result } = renderPageHook(new InMemoryGoalRepository([trip, dentist]));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.selectHorizon("long"));

    expect(result.current.view).toMatchObject({ horizon: "long", cards: [{ id: "trip" }] });
  });
});

function goalDueIn(id: string, daysFromToday: number, targetInCents = 500000): Goal {
  const due = new Date(Date.UTC(2026, 10, 13 + daysFromToday)).toISOString().slice(0, 10);
  return {
    id,
    title: `Meta ${id}`,
    targetInCents,
    initialSavedInCents: 0,
    dueDate: due,
  };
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

function cardsOf(goals: Goal[], horizon: GoalHorizon, transactions: Transaction[] = []) {
  return goalsPageView(goals, transactions, today, horizon).cards;
}

describe("goalsPageView: abas e ordem (BR-M06)", () => {
  it("separa curto prazo (até 90 dias) e longo prazo (mais que isso)", () => {
    const goals = [goalDueIn("a", 90), goalDueIn("b", 91), goalDueIn("c", 10)];

    expect(cardsOf(goals, "short").map((card) => card.id)).toEqual(["c", "a"]);
    expect(cardsOf(goals, "long").map((card) => card.id)).toEqual(["b"]);
  });

  it("ordena pelo prazo mais próximo, mesmo se a meta já venceu", () => {
    const goals = [goalDueIn("late", 40), goalDueIn("soon", 5), goalDueIn("overdue", -2)];

    expect(cardsOf(goals, "short").map((card) => card.id)).toEqual(["overdue", "soon", "late"]);
  });

  it("abre no curto prazo, e no longo só se for a única aba com metas", () => {
    const openedOn = (goals: Goal[]) => goalsPageView(goals, [], today, null).horizon;

    expect([
      openedOn([goalDueIn("a", 200)]),
      openedOn([goalDueIn("a", 200), goalDueIn("b", 20)]),
      openedOn([]),
    ]).toEqual(["long", "short", "short"]);
  });
});

describe("goalsPageView: o cartão de cada meta", () => {
  it("mostra o guardado, a porcentagem e o ritmo necessário", () => {
    const goals = [goalDueIn("trip", 30, 100000)];

    expect(cardsOf(goals, "short", [contribution("trip", 30000)])).toEqual([
      {
        id: "trip",
        title: "Meta trip",
        dueText: "até dom, 13 dez · faltam 30 dias",
        percentText: "30%",
        ratio: 0.3,
        isCompleted: false,
        savedText: "R$ 300,00 de R$ 1.000,00",
        paceText: "R$ 164 por semana",
      },
    ]);
  });

  it("meta concluída fica a 100%, sem ritmo", () => {
    const goals = [goalDueIn("trip", 30, 100000)];

    expect(cardsOf(goals, "short", [contribution("trip", 100000)])[0]).toMatchObject({
      percentText: "100%",
      isCompleted: true,
      paceText: null,
    });
  });
});

const textFor = (remainingInCents: number, daysLeft: number) =>
  paceText(new RequiredPaceService().suggestionFor(remainingInCents, daysLeft));

describe("paceText (BR-M04)", () => {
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
