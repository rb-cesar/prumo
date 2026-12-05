import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { FixedClock } from "../../../../infra/fixed-clock";
import {
  type EnvelopeRepository,
  InMemoryEnvelopeRepository,
} from "../../../../repositories/envelope.repository";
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
import { newTaskSchema } from "../../../../schemas/task.schema";
import { newTransactionSchema, type Transaction } from "../../../../schemas/transaction.schema";
import { EnvelopeService } from "../../../../services/envelope.service";
import { OpeningBalanceService } from "../../../../services/opening-balance.service";
import { TaskService } from "../../../../services/task.service";
import { TaskStageChangeService } from "../../../../services/task-stage-change.service";
import { TransactionService } from "../../../../services/transaction.service";
import { type MoneyPageDeps, useMoneyPage } from "./use-money-page";

const today = "2026-11-13";

const housing = envelopeSchema.parse({
  id: "housing",
  name: "Moradia",
  budgetInCents: 220000,
  isFixed: true,
});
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
  repositories: FinanceRepositories,
  tasks: TaskRepository = new InMemoryTaskRepository(),
) {
  let nextId = 1;
  const clock = new FixedClock(today);
  const finance = financeServices(repositories, clock);
  const deps: MoneyPageDeps = {
    ...finance,
    taskService: new TaskService(tasks, clock),
    taskStageChangeService: new TaskStageChangeService(tasks, finance.transactionService, clock),
    clock,
    generateId: () => `new-${nextId++}`,
  };
  return renderHook(() => useMoneyPage(deps), { wrapper: createWrapper() });
}

function fakeRepositories(seed: FinanceSeed = {}) {
  return {
    transactions: new InMemoryTransactionRepository(seed.transactions),
    envelopes: new InMemoryEnvelopeRepository([housing, groceries]),
    openingBalance: new InMemoryOpeningBalanceRepository(seed.openingBalanceInCents),
  };
}

function createFailingRepositories(): FinanceRepositories {
  const fail = async () => {
    throw new Error("banco indisponível");
  };
  return {
    transactions: { list: fail, save: fail, saveAll: fail, remove: fail, removeOfTask: fail },
    envelopes: { list: fail },
    openingBalance: { get: fail, save: fail },
  };
}

const buyGroceries = newTransactionSchema.parse({
  id: "tx-1",
  kind: "expense",
  amountInCents: 55000,
  date: today,
  description: "Supermercado",
  envelopeId: "groceries",
});

describe("useMoneyPage: os quatro estados", () => {
  it("começa carregando", async () => {
    const { result } = renderPageHook(fakeRepositories());

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
  });

  it("mostra o erro quando os dados não carregam", async () => {
    const { result } = renderPageHook(createFailingRepositories());

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("mostra os envelopes, sem erro, mesmo sem nenhum lançamento", async () => {
    const { result } = renderPageHook(fakeRepositories());

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({
      monthText: "Novembro de 2026",
      monthName: "novembro",
      dayGroups: [],
      payables: [],
      envelopes: [{ name: "Moradia" }, { name: "Mercado" }],
    });
  });

  it("mostra lançamentos, totais, saldo e tarefas a pagar", async () => {
    const payInternet = newTaskSchema.parse({
      id: "bill",
      title: "Pagar a internet",
      money: { amountInCents: 11990, direction: "expense", envelopeId: null },
    });
    const { result } = renderPageHook(
      fakeRepositories({ transactions: [buyGroceries], openingBalanceInCents: 420000 }),
      new InMemoryTaskRepository([payInternet]),
    );

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({
      summary: { expenseText: "R$ 550", accountBalanceText: "R$ 3.650,00" },
      needsOpeningBalance: false,
      dayGroups: [{ dayText: "Hoje", rows: [{ description: "Supermercado" }] }],
      payables: [{ title: "Pagar a internet", amountText: "R$ 119,90" }],
    });
  });
});

describe("useMoneyPage: ações", () => {
  it("registra um gasto com a data de hoje e o envelope escolhido", async () => {
    const data = fakeRepositories();
    const { result } = renderPageHook(data);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.addTransaction({
        kind: "expense",
        amountText: "42,90",
        description: "Almoço",
        envelopeId: "groceries",
      });
    });

    expect(outcome).toEqual({ ok: true });
    expect((await data.transactions.list())[0]).toEqual({
      id: "new-1",
      kind: "expense",
      amountInCents: 4290,
      date: today,
      description: "Almoço",
      envelopeId: "groceries",
      taskId: null,
      goalId: null,
    });
  });

  it("registra uma receita sem envelope, mesmo que um envelope esteja escolhido", async () => {
    const data = fakeRepositories();
    const { result } = renderPageHook(data);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    await act(async () => {
      await result.current.actions.addTransaction({
        kind: "income",
        amountText: "800",
        description: "Freela",
        envelopeId: "groceries",
      });
    });

    expect((await data.transactions.list())[0]?.envelopeId).toBeNull();
  });

  it("recusa gasto sem envelope escolhido", async () => {
    const { result } = renderPageHook(fakeRepositories());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.addTransaction({
        kind: "expense",
        amountText: "10",
        description: "Café",
        envelopeId: "",
      });
    });

    expect(outcome).toEqual({ ok: false, reason: "expense-needs-envelope" });
  });

  it.each([
    ["abc", "amount-not-a-number"],
    ["0", "invalid-amount"],
  ])("recusa o valor %j", async (amountText, reason) => {
    const { result } = renderPageHook(fakeRepositories());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.addTransaction({
        kind: "expense",
        amountText,
        description: "Café",
        envelopeId: "groceries",
      });
    });

    expect(outcome).toEqual({ ok: false, reason });
  });

  it("exclui um lançamento e o gasto do envelope volta a cair", async () => {
    const { result } = renderPageHook(fakeRepositories({ transactions: [buyGroceries] }));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.removeTransaction("tx-1"));

    await waitFor(() =>
      expect(result.current.state).toMatchObject({
        dayGroups: [],
        envelopes: [{ name: "Moradia" }, { spentText: "R$ 0" }],
      }),
    );
  });

  it("filtra os lançamentos por envelope e limpa tocando de novo", async () => {
    const { result } = renderPageHook(fakeRepositories({ transactions: [buyGroceries] }));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.toggleEnvelopeFilter("housing"));
    expect(result.current.state).toMatchObject({
      envelopeFilter: { id: "housing", name: "Moradia" },
      dayGroups: [],
    });

    act(() => result.current.controls.toggleEnvelopeFilter("housing"));
    expect(result.current.state).toMatchObject({ envelopeFilter: null });
  });

  it("pede o saldo inicial até ele ser informado, e aceita zero", async () => {
    const data = fakeRepositories();
    const { result } = renderPageHook(data);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({ needsOpeningBalance: true });

    await act(async () => {
      await result.current.actions.saveOpeningBalance("0");
    });

    await waitFor(() => expect(result.current.state).toMatchObject({ needsOpeningBalance: false }));
    expect(await data.openingBalance.get()).toBe(0);
  });

  it("recusa um saldo inicial que não é número", async () => {
    const { result } = renderPageHook(fakeRepositories());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.saveOpeningBalance("abc");
    });

    expect(outcome).toEqual({ ok: false, reason: "amount-not-a-number" });
  });
});
