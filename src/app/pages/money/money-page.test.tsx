import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { newTaskSchema, type Task } from "@/schemas/task.schema";
import { newTransactionSchema, type Transaction } from "@/schemas/transaction.schema";
import { freezeDay, today } from "@/tests/freeze-day";
import {
  savedOpeningBalance,
  seedOpeningBalance,
  seedTasks,
  seedTransactions,
} from "@/tests/records";
import { renderWithQuery } from "@/tests/render-with-query";
import { MoneyPage } from "./money-page";

afterEach(cleanup);

/** O banco de teste já vem com os envelopes do app, entre eles "Mercado" (`groceries`). */
async function renderPage(
  seed: { transactions?: Transaction[]; openingBalanceInCents?: number; tasks?: Task[] } = {},
) {
  freezeDay();
  await seedTransactions(seed.transactions ?? []);
  await seedTasks(seed.tasks ?? []);
  if (seed.openingBalanceInCents !== undefined) {
    await seedOpeningBalance(seed.openingBalanceInCents);
  }
  renderWithQuery(<MoneyPage />);
}

const buyGroceries = newTransactionSchema.parse({
  id: "tx-1",
  kind: "expense",
  amountInCents: 14160,
  date: today,
  description: "Mercado do bairro",
  envelopeId: "groceries",
});

describe("MoneyPage: concluir uma tarefa a pagar", () => {
  const electricityBill = newTaskSchema.parse({
    id: "luz",
    title: "Pagar conta de luz",
    money: { amountInCents: 18740, direction: "expense", envelopeId: "groceries" },
  });

  it("lança o gasto, tira a tarefa de 'a pagar' e marca o lançamento como de uma tarefa", async () => {
    await renderPage({ openingBalanceInCents: 0, tasks: [electricityBill] });

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Lançar e concluir" }),
    );

    expect(await screen.findByText("de uma tarefa")).not.toBeNull();
    expect(screen.getByText("Nada a pagar ou receber")).not.toBeNull();
    expect(screen.getByText("− R$ 187,40")).not.toBeNull();
  });

  it("'Só concluir' tira de 'a pagar' sem criar lançamento", async () => {
    await renderPage({ openingBalanceInCents: 0, tasks: [electricityBill] });

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Só concluir" }),
    );

    expect(await screen.findByText("Nada a pagar ou receber")).not.toBeNull();
    expect(screen.getByText("Nenhum lançamento")).not.toBeNull();
  });
});

describe("MoneyPage", () => {
  it("mostra o mês, os envelopes e explica quando não há lançamentos", async () => {
    await renderPage({ openingBalanceInCents: 0 });

    expect(await screen.findByText("Novembro de 2026")).not.toBeNull();
    expect(screen.getByText("Envelopes de novembro")).not.toBeNull();
    expect(screen.getByText("Restam R$ 1.100,00")).not.toBeNull();
    expect(screen.getByText("Nenhum lançamento")).not.toBeNull();
  });

  it("pede o saldo inicial na primeira vez e guarda o que for informado", async () => {
    await renderPage();

    const sheet = within(await screen.findByRole("dialog", { name: "Saldo inicial" }));
    fireEvent.change(sheet.getByLabelText("Saldo hoje"), { target: { value: "4200" } });
    fireEvent.click(sheet.getByRole("button", { name: "Salvar" }));

    await waitFor(async () => expect(await savedOpeningBalance()).toBe(420000));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("R$ 4.200,00")).not.toBeNull();
  });

  it("deixa fechar o pedido de saldo com Agora não", async () => {
    await renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Agora não" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "informar saldo inicial" })).not.toBeNull();
  });

  it("registra um gasto pela folha Adicionar", async () => {
    await renderPage({ openingBalanceInCents: 0 });
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));

    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "42,90" } });
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Almoço" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Almoço")).not.toBeNull();
    expect(screen.getByText("− R$ 42,90")).not.toBeNull();
  });

  it("avisa quando a descrição está vazia", async () => {
    await renderPage({ openingBalanceInCents: 0 });
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "10" } });

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Escreva uma descrição curta.");
  });

  it("exclui um lançamento em dois passos", async () => {
    await renderPage({ transactions: [buyGroceries], openingBalanceInCents: 0 });
    fireEvent.click(await screen.findByText("Mercado do bairro"));

    const sheet = within(screen.getByRole("dialog"));
    fireEvent.click(sheet.getByRole("button", { name: "Excluir lançamento" }));
    fireEvent.click(sheet.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() => expect(screen.queryByText("Mercado do bairro")).toBeNull());
  });

  it("filtra os lançamentos tocando no envelope", async () => {
    await renderPage({ transactions: [buyGroceries], openingBalanceInCents: 0 });
    await screen.findByText("Mercado do bairro");

    fireEvent.click(screen.getByRole("button", { name: /^Mercado R/ }));

    expect(await screen.findByText("Mostrando Mercado · limpar")).not.toBeNull();
  });
});
