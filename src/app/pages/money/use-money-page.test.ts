import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InMemoryTaskRepository, type TaskRepository } from "@/repositories/task.repository";
import { newTaskSchema } from "@/schemas/task.schema";
import {
  buyGroceries,
  createFailingRepositories,
  type FinanceRepositories,
  fakeRepositories,
  renderMoneyHook,
} from "./money.test-helpers";
import { useMoneyPage } from "./use-money-page";

const renderPage = (repositories: FinanceRepositories, tasks?: TaskRepository) =>
  renderMoneyHook(() => useMoneyPage(), repositories, tasks);

describe("useMoneyPage: os quatro estados", () => {
  it("começa carregando", async () => {
    const { result } = renderPage(fakeRepositories());

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
  });

  it("mostra o erro quando os dados não carregam", async () => {
    const { result } = renderPage(createFailingRepositories());

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("mostra os envelopes, sem erro, mesmo sem nenhum lançamento", async () => {
    const { result } = renderPage(fakeRepositories());

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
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
    const { result } = renderPage(
      fakeRepositories({ transactions: [buyGroceries], openingBalanceInCents: 420000 }),
      new InMemoryTaskRepository([payInternet]),
    );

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
    const { result } = renderPage(fakeRepositories({ transactions: [buyGroceries] }));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.removeTransaction("tx-1"));

    await waitFor(() =>
      expect(result.current.view).toMatchObject({
        dayGroups: [],
        envelopes: [{ name: "Moradia" }, { spentText: "R$ 0" }],
      }),
    );
  });

  it("filtra os lançamentos por envelope e limpa tocando de novo", async () => {
    const { result } = renderPage(fakeRepositories({ transactions: [buyGroceries] }));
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
    const { result } = renderPage(fakeRepositories());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ needsOpeningBalance: true });
    expect(result.current.state.openSheet).toEqual({ kind: "opening-balance" });

    act(() => result.current.controls.closeSheet());

    expect(result.current.state.openSheet).toBeNull();
  });

  it("não pede o saldo inicial quando ele já foi informado", async () => {
    const { result } = renderPage(fakeRepositories({ openingBalanceInCents: 0 }));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    expect(result.current.state.openSheet).toBeNull();
  });

  it("mostra no detalhe o lançamento tocado", async () => {
    const { result } = renderPage(fakeRepositories({ transactions: [buyGroceries] }));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.openDetail("tx-1"));

    expect(result.current.view?.detailRow).toMatchObject({ description: "Supermercado" });
  });
});
