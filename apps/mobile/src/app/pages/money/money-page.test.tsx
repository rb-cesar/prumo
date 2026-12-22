import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { transaction } from "@/tests/finances";
import { renderWithQuery } from "@/tests/render-with-query";
import { backlogTask, expenseCompletion } from "@/tests/tasks";
import { MoneyPage } from "./money-page";

afterEach(cleanup);

const bill = backlogTask({
  money: { amountInCents: 18420, direction: "expense", envelopeId: "groceries" },
});

async function openAddSheet() {
  fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
  return within(screen.getByRole("dialog"));
}

function fill(sheet: ReturnType<typeof within>, label: string, value: string) {
  fireEvent.change(sheet.getByLabelText(label), { target: { value } });
}

describe("MoneyPage", () => {
  it("mostra o mês, os envelopes e explica quando não há lançamentos", async () => {
    renderWithQuery(<MoneyPage />);

    expect(await screen.findByText("Novembro de 2026")).not.toBeNull();
    expect(screen.getByText("Envelopes de novembro")).not.toBeNull();
    expect(screen.getByText("Restam R$ 1.100,00")).not.toBeNull();
    expect(screen.getByText("Nenhum lançamento")).not.toBeNull();
  });

  it("concluir uma tarefa a pagar pergunta e, se lançar, tira de 'a pagar'", async () => {
    fakeApi.hasTasks([bill]);
    fakeApi.answer("GET /tasks/task-1/completion", 200, { completion: expenseCompletion() });
    fakeApi.answer("PUT /tasks/task-1/stage", 204);
    renderWithQuery(<MoneyPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" }));
    const sheet = within(await screen.findByRole("dialog"));
    fakeApi.hasTasks([]);
    fakeApi.hasFinances({ transactions: [transaction({ taskId: "task-1" })] });

    fireEvent.click(sheet.getByRole("button", { name: "Lançar e concluir" }));

    expect(await screen.findByText("de uma tarefa")).not.toBeNull();
    expect(screen.getByText("Nada a pagar ou receber")).not.toBeNull();
  });

  it("pede o saldo inicial na primeira vez e manda o que for informado", async () => {
    fakeApi.hasFinances({ needsOpeningBalance: true });
    fakeApi.answer("PUT /opening-balance", 204);
    renderWithQuery(<MoneyPage />);
    const sheet = within(await screen.findByRole("dialog", { name: "Saldo inicial" }));
    fill(sheet, "Saldo hoje", "4200");

    fireEvent.click(sheet.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fakeApi.requestsTo("PUT /opening-balance")).toMatchObject([
      { body: { amountInCents: 420000 } },
    ]);
  });

  it("recusa um saldo que não é número", async () => {
    fakeApi.hasFinances({ needsOpeningBalance: true });
    renderWithQuery(<MoneyPage />);
    const sheet = within(await screen.findByRole("dialog"));
    fill(sheet, "Saldo hoje", "abc");

    fireEvent.click(sheet.getByRole("button", { name: "Salvar" }));

    expect((await sheet.findByRole("alert")).textContent).toContain("4.200,00");
    expect(fakeApi.requestsTo("PUT /opening-balance")).toEqual([]);
  });

  it("deixa fechar o pedido de saldo com Agora não", async () => {
    fakeApi.hasFinances({ needsOpeningBalance: true });
    renderWithQuery(<MoneyPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Agora não" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "informar saldo inicial" })).not.toBeNull();
  });

  it("registra um gasto no primeiro envelope", async () => {
    fakeApi.answer("POST /transactions", 201);
    renderWithQuery(<MoneyPage />);
    const sheet = await openAddSheet();
    fill(sheet, "Valor", "42,90");
    fill(sheet, "Descrição", "Almoço");

    fireEvent.click(sheet.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fakeApi.requestsTo("POST /transactions")).toMatchObject([
      { body: { kind: "expense", amountInCents: 4290, envelopeId: "housing" } },
    ]);
  });

  it.each([
    ["sem descrição", "10", "", "Escreva uma descrição curta."],
    ["com valor que não é número", "abc", "Café", "O valor não parece certo."],
  ])("não manda um lançamento %s", async (_case, amount, description, message) => {
    renderWithQuery(<MoneyPage />);
    const sheet = await openAddSheet();
    fill(sheet, "Valor", amount);
    fill(sheet, "Descrição", description);

    fireEvent.click(sheet.getByRole("button", { name: "Salvar" }));

    expect((await sheet.findByRole("alert")).textContent).toContain(message);
    expect(fakeApi.requestsTo("POST /transactions")).toEqual([]);
  });

  it("sem internet, mantém o que foi digitado", async () => {
    renderWithQuery(<MoneyPage />);
    const sheet = await openAddSheet();
    fill(sheet, "Valor", "10");
    fill(sheet, "Descrição", "Café");
    fakeApi.goOffline();

    fireEvent.click(sheet.getByRole("button", { name: "Salvar" }));

    expect((await sheet.findByRole("alert")).textContent).toContain("Confira a internet");
    expect((sheet.getByLabelText("Descrição") as HTMLInputElement).value).toBe("Café");
  });

  it("exclui um lançamento em dois passos", async () => {
    fakeApi.hasFinances({ transactions: [transaction()] });
    fakeApi.answer("DELETE /transactions/tx-1", 204);
    renderWithQuery(<MoneyPage />);
    fireEvent.click(await screen.findByText("Mercado do bairro"));
    const sheet = within(screen.getByRole("dialog"));
    fireEvent.click(sheet.getByRole("button", { name: "Excluir lançamento" }));
    fakeApi.hasFinances({ transactions: [] });

    fireEvent.click(sheet.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() => expect(screen.queryByText("Mercado do bairro")).toBeNull());
    expect(fakeApi.requestsTo("DELETE /transactions/tx-1")).toHaveLength(1);
  });
});
