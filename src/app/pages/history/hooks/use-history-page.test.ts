import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { FixedClock } from "../../../../infra/fixed-clock";
import { InMemoryCycleClosingRepository } from "../../../../repositories/cycle-closing.repository";
import { InMemoryCycleReviewRepository } from "../../../../repositories/cycle-review.repository";
import { InMemoryEnvelopeRepository } from "../../../../repositories/envelope.repository";
import { InMemoryOpeningBalanceRepository } from "../../../../repositories/opening-balance.repository";
import {
  InMemoryTaskRepository,
  type TaskRepository,
} from "../../../../repositories/task.repository";
import { InMemoryTransactionRepository } from "../../../../repositories/transaction.repository";
import { newCycleReviewSchema } from "../../../../schemas/cycle-review.schema";
import { envelopeSchema } from "../../../../schemas/envelope.schema";
import { newTaskSchema } from "../../../../schemas/task.schema";
import { newTransactionSchema, type Transaction } from "../../../../schemas/transaction.schema";
import { CycleService } from "../../../../services/cycle.service";
import { CycleReviewService } from "../../../../services/cycle-review.service";
import { CycleSettlementService } from "../../../../services/cycle-settlement.service";
import { EnvelopeService } from "../../../../services/envelope.service";
import { OpeningBalanceService } from "../../../../services/opening-balance.service";
import { TaskService } from "../../../../services/task.service";
import { TransactionService } from "../../../../services/transaction.service";
import { type HistoryPageDeps, useHistoryPage } from "./use-history-page";

const today = "2026-11-25";
const currentCycle = new CycleService().containing(today);
const lastWeek = new CycleService().containing("2026-11-18");

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

function renderPageHook({
  tasks = new InMemoryTaskRepository(),
  reviews = new InMemoryCycleReviewRepository(),
  transactions = [] as Transaction[],
}: {
  tasks?: TaskRepository;
  reviews?: InMemoryCycleReviewRepository;
  transactions?: Transaction[];
} = {}) {
  const clock = new FixedClock(today);
  const envelopeRepository = new InMemoryEnvelopeRepository([groceries]);
  const transactionService = new TransactionService(
    new InMemoryTransactionRepository(transactions),
    envelopeRepository,
    clock,
  );
  const deps: HistoryPageDeps = {
    cycleReviewService: new CycleReviewService(reviews, clock),
    cycleSettlementService: new CycleSettlementService(
      tasks,
      new InMemoryCycleClosingRepository(),
      new TaskService(tasks, clock),
      clock,
    ),
    transactionService,
    envelopeService: new EnvelopeService(envelopeRepository),
    openingBalanceService: new OpeningBalanceService(new InMemoryOpeningBalanceRepository()),
    clock,
  };
  return renderHook(() => useHistoryPage(deps), { wrapper: createWrapper() });
}

function createFailingTasksRepository(): TaskRepository {
  const fail = async () => {
    throw new Error("banco indisponível");
  };
  return { list: fail, save: fail, remove: fail };
}

function groceriesSpending(id: string, date: string) {
  return newTransactionSchema.parse({
    id,
    kind: "expense",
    amountInCents: 5000,
    date,
    description: "Mercado",
    envelopeId: "groceries",
  });
}

describe("useHistoryPage: os três estados", () => {
  it("começa carregando e depois abre na visão Meses", async () => {
    const { result } = renderPageHook();

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({ view: "months" });
  });

  it("mostra o erro quando os dados não carregam", async () => {
    const { result } = renderPageHook({ tasks: createFailingTasksRepository() });

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("histórico vazio: sem meses, só o ciclo de hoje, sem cronologia", async () => {
    const { result } = renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({
      months: { rows: [], insights: [] },
      cycles: { rows: [{ isCurrent: true, doneText: "0/0" }], reviews: [] },
      timeline: { groups: [], hasMore: false },
    });
  });
});

describe("useHistoryPage: o que mostra", () => {
  it("anota o fechamento do ciclo que acabou e o mostra na lista de ciclos", async () => {
    const tasks = new InMemoryTaskRepository([
      newTaskSchema.parse({
        id: "a",
        title: "A",
        cycleStart: lastWeek.start,
        stage: "done",
        doneDate: "2026-11-19",
      }),
      newTaskSchema.parse({ id: "b", title: "B", cycleStart: lastWeek.start }),
    ]);

    const { result } = renderPageHook({ tasks });

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({
      cycles: {
        rows: [
          { isCurrent: true },
          { title: "Ciclo 15 a 21 nov", doneText: "1/2", isCurrent: false },
        ],
      },
    });
  });

  it("junta os meses, as revisões e a cronologia", async () => {
    const review = newCycleReviewSchema.parse({
      cycleStart: currentCycle.start,
      worked: "Planejei",
      hindered: "",
      changeNext: "",
      savedOn: today,
    });
    const { result } = renderPageHook({
      reviews: new InMemoryCycleReviewRepository([review]),
      transactions: [groceriesSpending("tx-1", "2026-11-20")],
    });

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({
      months: {
        rows: [{ label: "nov", expenseText: "R$ 50" }],
        partialNote: "* Novembro até o dia 25.",
      },
      cycles: { reviews: [{ title: "Revisão do ciclo 22 a 28 nov · hoje" }] },
      timeline: { groups: [{ dayText: "sex, 20 nov" }] },
    });
  });
});

describe("useHistoryPage: controles", () => {
  it("troca a visão", async () => {
    const { result } = renderPageHook();
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.selectView("timeline"));

    expect(result.current.state).toMatchObject({ view: "timeline" });
  });

  it("a cronologia mostra 30 eventos e o Ver mais traz mais 30", async () => {
    const manySpendings = Array.from({ length: 45 }, (_, index) =>
      groceriesSpending(`tx-${index}`, "2026-11-20"),
    );
    const { result } = renderPageHook({ transactions: manySpendings });
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    const shownCount = () =>
      result.current.state.status === "ready"
        ? result.current.state.timeline.groups.flatMap((group) => group.rows).length
        : 0;

    expect([
      shownCount(),
      (result.current.state as { timeline: { hasMore: boolean } }).timeline.hasMore,
    ]).toEqual([30, true]);

    act(() => result.current.controls.showMoreTimeline());

    expect([
      shownCount(),
      (result.current.state as { timeline: { hasMore: boolean } }).timeline.hasMore,
    ]).toEqual([45, false]);
  });
});
