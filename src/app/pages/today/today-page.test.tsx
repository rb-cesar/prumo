import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { newTaskSchema, type Task } from "@/schemas/task.schema";
import { newTransactionSchema, type Transaction } from "@/schemas/transaction.schema";
import { freezeDay, today } from "@/tests/freeze-day";
import {
  savedReviews,
  savedTransactions,
  seedOpeningBalance,
  seedTasks,
  seedTransactions,
} from "@/tests/records";
import { renderWithQuery } from "@/tests/render-with-query";
import { TodayPage } from "./today-page";

afterEach(cleanup);

/** O banco de teste já vem com os envelopes do app; os do dia a dia somam R$ 2.850. */
async function renderPage(tasks: Task[] = [], transactions: Transaction[] = []) {
  freezeDay();
  await seedTasks(tasks);
  await seedTransactions(transactions);
  await seedOpeningBalance(0);
  renderWithQuery(<TodayPage />);
}

function taskDueToday(money: Task["money"] = null) {
  return newTaskSchema.parse({
    id: "luz",
    title: "Pagar conta de luz",
    dueDate: today,
    cycleStart: "2026-11-08",
    money,
  });
}

describe("TodayPage", () => {
  it("mostra o pode gastar hoje, o ciclo e os avisos de dia vazio", async () => {
    await renderPage();

    expect(await screen.findByText("Pode gastar hoje")).not.toBeNull();
    expect(screen.getByText("R$ 158,33")).not.toBeNull();
    expect(screen.getByText("Nada pendente para hoje")).not.toBeNull();
    expect(screen.getByText("Nenhum vencimento nos próximos 7 dias")).not.toBeNull();
    expect(screen.getByText("Nenhuma meta ainda")).not.toBeNull();
    expect(screen.getByText("Ciclo 8 a 14 nov")).not.toBeNull();
  });

  it("lista o que vence hoje e conclui ao tocar no círculo", async () => {
    await renderPage([taskDueToday()]);
    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" }));

    await waitFor(() => expect(screen.getByText("Nada pendente para hoje")).not.toBeNull());
    expect(screen.getByText("1 de 1")).not.toBeNull();
  });

  it("concluir uma tarefa com valor pergunta e, se lançar, o gasto entra no financeiro", async () => {
    await renderPage([
      taskDueToday({ amountInCents: 18740, direction: "expense", envelopeId: "groceries" }),
    ]);
    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" }));

    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Lançar e concluir" }),
    );

    await waitFor(async () => expect(await savedTransactions()).toHaveLength(1));
    await waitFor(() => expect(screen.getByText("Nada pendente para hoje")).not.toBeNull());
  });

  it("mostra o que vence nos próximos dias, com o valor", async () => {
    await renderPage([
      newTaskSchema.parse({
        id: "salary",
        title: "Receber o freela",
        dueDate: "2026-11-15",
        money: { amountInCents: 80000, direction: "income", envelopeId: null },
      }),
    ]);

    expect(await screen.findByText("Receber o freela")).not.toBeNull();
    expect(screen.getByText("+R$ 800,00")).not.toBeNull();
  });
  it("mostra o gasto do dia a dia na semana contra o plano semanal", async () => {
    const transactions = [
      newTransactionSchema.parse({
        id: "tx-1",
        kind: "expense",
        amountInCents: 30000,
        date: "2026-11-10",
        description: "Mercado",
        envelopeId: "groceries",
      }),
    ];
    await renderPage([], transactions);

    expect(await screen.findByText("Gasto do dia a dia na semana")).not.toBeNull();
    // Plano: R$ 2.850 ÷ 30 × 7 = R$ 665.
    expect(screen.getByText("R$ 300 de R$ 665")).not.toBeNull();
  });

  it("revisa o ciclo: pede pelo menos uma resposta, salva e troca o botão pelo aviso", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Fazer a revisão do ciclo" }));
    const sheet = await screen.findByRole("dialog", { name: "Revisão do ciclo 8 a 14 nov" });

    fireEvent.click(within(sheet).getByRole("button", { name: "Salvar revisão" }));
    expect((await within(sheet).findByRole("alert")).textContent).toBe(
      "Responda pelo menos uma pergunta para salvar a revisão.",
    );

    fireEvent.change(within(sheet).getByLabelText("O que funcionou?"), {
      target: { value: "Planejei na segunda" },
    });
    fireEvent.click(within(sheet).getByRole("button", { name: "Salvar revisão" }));

    expect(await screen.findByText("Revisão do ciclo salva.")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Fazer a revisão do ciclo" })).toBeNull();
    const [review] = await savedReviews();
    expect(review).toEqual({
      cycleStart: "2026-11-08",
      worked: "Planejei na segunda",
      hindered: "—",
      changeNext: "—",
      savedOn: today,
    });
  });
});
