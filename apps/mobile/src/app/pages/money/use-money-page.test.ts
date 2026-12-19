import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { newTaskSchema, type Task } from "@/schemas/task.schema";
import { newTransactionSchema, type Transaction } from "@/schemas/transaction.schema";
import { freezeDay, today } from "@/tests/freeze-day";
import { seedOpeningBalance, seedTasks, seedTransactions } from "@/tests/records";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { testAppDatabase } from "@/tests/test-app-database";
import { useMoneyPage } from "./use-money-page";

const buyGroceries = newTransactionSchema.parse({
  id: "tx-1",
  kind: "expense",
  amountInCents: 55000,
  date: today,
  description: "Supermercado",
  envelopeId: "groceries",
});

type Seed = { transactions?: Transaction[]; openingBalanceInCents?: number; tasks?: Task[] };

/** O banco de teste já vem com os envelopes do app; "Moradia" e "Mercado" são os primeiros. */
async function renderPage(seed: Seed = {}) {
  freezeDay();
  await seedTransactions(seed.transactions ?? []);
  await seedTasks(seed.tasks ?? []);
  if (seed.openingBalanceInCents !== undefined) {
    await seedOpeningBalance(seed.openingBalanceInCents);
  }
  return renderHookWithQuery(() => useMoneyPage());
}

describe("useMoneyPage: os quatro estados", () => {
  it("começa carregando", async () => {
    const { result } = await renderPage();

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
  });

  it("mostra o erro quando os dados não carregam", async () => {
    const failing = vi
      .spyOn(testAppDatabase, "queryAll")
      .mockRejectedValue(new Error("banco indisponível"));
    const { result } = await renderPage();

    await waitFor(() => expect(result.current.state.status).toBe("error"));
    failing.mockRestore();
  });

  it("mostra os envelopes, sem erro, mesmo sem nenhum lançamento", async () => {
    const { result } = await renderPage();

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      monthText: "Novembro de 2026",
      monthName: "novembro",
      dayGroups: [],
      payables: [],
    });
    expect(result.current.view?.envelopes.slice(0, 2)).toMatchObject([
      { name: "Moradia" },
      { name: "Mercado" },
    ]);
  });

  it("mostra lançamentos, totais, saldo e tarefas a pagar", async () => {
    const payInternet = newTaskSchema.parse({
      id: "bill",
      title: "Pagar a internet",
      money: { amountInCents: 11990, direction: "expense", envelopeId: null },
    });
    const { result } = await renderPage({
      transactions: [buyGroceries],
      openingBalanceInCents: 420000,
      tasks: [payInternet],
    });

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      summary: { expenseText: "R$ 550", accountBalanceText: "R$ 3.650,00" },
      needsOpeningBalance: false,
      dayGroups: [{ dayText: "Hoje", rows: [{ description: "Supermercado" }] }],
      payables: [{ title: "Pagar a internet", amountText: "R$ 119,90" }],
    });
  });
});

describe("useMoneyPage: ações e folhas", () => {
  it("exclui um lançamento e o gasto do envelope volta a cair", async () => {
    const { result } = await renderPage({ transactions: [buyGroceries] });
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.removeTransaction("tx-1"));

    await waitFor(() => expect(result.current.view).toMatchObject({ dayGroups: [] }));
    expect(result.current.view?.envelopes[1]).toMatchObject({ spentText: "R$ 0" });
  });

  it("filtra os lançamentos por envelope e limpa tocando de novo", async () => {
    const { result } = await renderPage({ transactions: [buyGroceries] });
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.toggleEnvelopeFilter("housing"));
    expect(result.current.view).toMatchObject({
      envelopeFilter: { id: "housing", name: "Moradia" },
      dayGroups: [],
    });

    act(() => result.current.controls.toggleEnvelopeFilter("housing"));
    expect(result.current.view).toMatchObject({ envelopeFilter: null });
  });

  it("pede o saldo inicial sozinho e, fechado, não pede de novo", async () => {
    const { result } = await renderPage();
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ needsOpeningBalance: true });
    expect(result.current.state.openSheet).toEqual({ kind: "opening-balance" });

    act(() => result.current.controls.closeSheet());

    expect(result.current.state.openSheet).toBeNull();
  });

  it("não pede o saldo inicial quando ele já foi informado", async () => {
    const { result } = await renderPage({ openingBalanceInCents: 0 });
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    expect(result.current.state.openSheet).toBeNull();
  });

  it("mostra no detalhe o lançamento tocado", async () => {
    const { result } = await renderPage({ transactions: [buyGroceries] });
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.openDetail("tx-1"));

    expect(result.current.view?.detailRow).toMatchObject({ description: "Supermercado" });
  });
});
