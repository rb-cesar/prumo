import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { FixedClock } from "../../../../infra/fixed-clock";
import { InMemoryCycleClosingRepository } from "../../../../repositories/cycle-closing.repository";
import { InMemoryCycleReviewRepository } from "../../../../repositories/cycle-review.repository";
import {
  type EnvelopeRepository,
  InMemoryEnvelopeRepository,
} from "../../../../repositories/envelope.repository";
import { InMemoryGoalRepository } from "../../../../repositories/goal.repository";
import {
  InMemoryOpeningBalanceRepository,
  type OpeningBalanceRepository,
} from "../../../../repositories/opening-balance.repository";
import {
  InMemoryTaskRepository,
  type TaskRepository,
} from "../../../../repositories/task.repository";
import {
  InMemoryTransactionRepository,
  type TransactionRepository,
} from "../../../../repositories/transaction.repository";
import { envelopeSchema } from "../../../../schemas/envelope.schema";
import type { Goal } from "../../../../schemas/goal.schema";
import { newTaskSchema } from "../../../../schemas/task.schema";
import { newTransactionSchema, type Transaction } from "../../../../schemas/transaction.schema";
import { CycleService } from "../../../../services/cycle.service";
import { CycleReviewService } from "../../../../services/cycle-review.service";
import { CycleSettlementService } from "../../../../services/cycle-settlement.service";
import { EnvelopeService } from "../../../../services/envelope.service";
import { GoalService } from "../../../../services/goal.service";
import { OpeningBalanceService } from "../../../../services/opening-balance.service";
import { TaskService } from "../../../../services/task.service";
import { TaskStageChangeService } from "../../../../services/task-stage-change.service";
import { TransactionService } from "../../../../services/transaction.service";
import { type TodayPageDeps, useTodayPage } from "./use-today-page";

const today = "2026-11-13";
const currentCycle = new CycleService().containing(today);

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

/** Onde o teste olha o que foi gravado. */
type FinanceRepositories = {
  transactions: TransactionRepository;
  envelopes: EnvelopeRepository;
  openingBalance: OpeningBalanceRepository;
};

type FinanceSeed = { transactions?: Transaction[]; openingBalanceInCents?: number };

function financeServices(repositories: FinanceRepositories, clock: FixedClock) {
  const transactionService = new TransactionService(
    repositories.transactions,
    repositories.envelopes,
    clock,
  );
  return {
    transactionService,
    envelopeService: new EnvelopeService(repositories.envelopes),
    openingBalanceService: new OpeningBalanceService(repositories.openingBalance),
  };
}

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

function renderPageHook(
  tasks: TaskRepository,
  repositories: FinanceRepositories = fakeFinance(),
  goals: Goal[] = [],
  closings = new InMemoryCycleClosingRepository(),
) {
  const clock = new FixedClock(today);
  const finance = financeServices(repositories, clock);
  const deps: TodayPageDeps = {
    ...finance,
    cycleReviewService: new CycleReviewService(new InMemoryCycleReviewRepository(), clock),
    cycleSettlementService: new CycleSettlementService(
      tasks,
      closings,
      new TaskService(tasks, clock),
      clock,
    ),
    taskStageChangeService: new TaskStageChangeService(tasks, finance.transactionService, clock),
    goalService: new GoalService(
      new InMemoryGoalRepository(goals),
      finance.transactionService,
      clock,
    ),
    clock,
    generateId: () => "new-id",
  };
  return renderHook(() => useTodayPage(deps), { wrapper: createWrapper() });
}

function fakeFinance(seed: FinanceSeed = {}) {
  return {
    transactions: new InMemoryTransactionRepository(seed.transactions),
    envelopes: new InMemoryEnvelopeRepository([groceries]),
    openingBalance: new InMemoryOpeningBalanceRepository(seed.openingBalanceInCents),
  };
}

function createFailingTasksRepository(): TaskRepository {
  const fail = async () => {
    throw new Error("banco indisponível");
  };
  return { list: fail, save: fail, remove: fail };
}

const buyGroceries = newTransactionSchema.parse({
  id: "tx-1",
  kind: "expense",
  amountInCents: 10000,
  date: today,
  description: "Mercado",
  envelopeId: "groceries",
});
const saveForTrip = newTransactionSchema.parse({
  id: "tx-2",
  kind: "saving",
  amountInCents: 60000,
  date: today,
  description: "Aporte",
});

describe("useTodayPage: os três estados", () => {
  it("começa carregando e depois mostra o dia", async () => {
    const { result } = renderPageHook(new InMemoryTaskRepository());

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({ dateText: "13 de novembro" });
  });

  it("mostra o erro quando os dados não carregam", async () => {
    const { result } = renderPageHook(createFailingTasksRepository());

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("mostra o dia vazio, sem erro, quando não há tarefas nem lançamentos", async () => {
    const { result } = renderPageHook(new InMemoryTaskRepository());

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({
      focusRows: [],
      upcomingRows: [],
      cycle: { summaryText: "0 de 0" },
    });
  });
});

describe("useTodayPage: o que mostra", () => {
  it("junta o pode gastar hoje, os números, a agenda e o ciclo", async () => {
    const dueToday = newTaskSchema.parse({
      id: "bill",
      title: "Pagar a internet",
      dueDate: today,
      cycleStart: currentCycle.start,
      money: { amountInCents: 11990, direction: "expense", envelopeId: null },
    });
    const dueSoon = newTaskSchema.parse({ id: "later", title: "Dentista", dueDate: "2026-11-15" });
    const finance = fakeFinance({
      transactions: [buyGroceries, saveForTrip],
      openingBalanceInCents: 420000,
    });

    const { result } = renderPageHook(new InMemoryTaskRepository([dueToday, dueSoon]), finance);

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({
      hero: { allowanceText: "R$ 55,55" },
      stats: {
        accountBalanceText: "R$ 3.500",
        dueSoonText: "R$ 120",
        savedText: "R$ 600",
      },
      focusRows: [{ title: "Pagar a internet" }],
      upcomingRows: [{ title: "Dentista", dayText: "dom, 15 nov" }],
      cycle: { cycleLabel: "8 a 14 nov", summaryText: "0 de 1" },
    });
  });

  it("mostra a meta em foco com o aporte que já foi feito", async () => {
    const trip: Goal = {
      id: "trip",
      title: "Viagem",
      targetInCents: 100000,
      initialSavedInCents: 0,
      dueDate: "2026-12-13",
    };
    const finance = fakeFinance({
      transactions: [
        newTransactionSchema.parse({
          id: "tx-9",
          kind: "saving",
          amountInCents: 40000,
          date: today,
          description: "Aporte: Viagem",
          goalId: "trip",
        }),
      ],
    });

    const { result } = renderPageHook(new InMemoryTaskRepository(), finance, [trip]);

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({
      focusGoal: { status: "in-focus", title: "Viagem", percentText: "40%" },
    });
  });

  it("sem metas, a meta em foco avisa que não há nenhuma", async () => {
    const { result } = renderPageHook(new InMemoryTaskRepository());

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({ focusGoal: { status: "no-goals" } });
  });

  it("sem saldo inicial, não inventa saldo em conta", async () => {
    const { result } = renderPageHook(new InMemoryTaskRepository());

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({ stats: { accountBalanceText: "—" } });
  });

  it("devolve ao backlog, gravando, o que sobrou de um ciclo que acabou, e anota o fechamento", async () => {
    const lastWeek = new CycleService().containing("2026-11-03");
    const leftover = newTaskSchema.parse({
      id: "old",
      title: "Sobrou",
      cycleStart: lastWeek.start,
      stage: "doing",
    });
    const tasks = new InMemoryTaskRepository([leftover]);
    const closings = new InMemoryCycleClosingRepository();

    const { result } = renderPageHook(tasks, fakeFinance(), [], closings);

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({ focusRows: [] });
    expect((await tasks.list())[0]?.cycleStart).toBeNull();
    expect(await closings.list()).toEqual([{ cycleStart: lastWeek.start, plannedCount: 1 }]);
  });
});

describe("useTodayPage: concluir", () => {
  it("concluir uma tarefa sem valor tira da lista e conta no ciclo", async () => {
    const task = newTaskSchema.parse({
      id: "a",
      title: "Ligar",
      dueDate: today,
      cycleStart: currentCycle.start,
    });
    const { result } = renderPageHook(new InMemoryTaskRepository([task]));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.completeTask("a"));

    await waitFor(() =>
      expect(result.current.state).toMatchObject({
        focusRows: [],
        cycle: { summaryText: "1 de 1" },
      }),
    );
  });

  it("concluir uma tarefa com valor abre a pergunta de lançar antes", async () => {
    const task = newTaskSchema.parse({
      id: "bill",
      title: "Pagar",
      dueDate: today,
      cycleStart: currentCycle.start,
      money: { amountInCents: 5000, direction: "expense", envelopeId: "groceries" },
    });
    const { result } = renderPageHook(new InMemoryTaskRepository([task]));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.completeTask("bill"));

    await waitFor(() => expect(result.current.completion.pending).not.toBeNull());
    expect(result.current.state).toMatchObject({ focusRows: [{ title: "Pagar" }] });
  });
});
