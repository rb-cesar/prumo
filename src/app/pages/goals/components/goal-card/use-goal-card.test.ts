import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderHookWithServices } from "@/app/render-with-services.test-helpers";
import { FixedClock } from "@/infra/fixed-clock";
import { InMemoryEnvelopeRepository } from "@/repositories/envelope.repository";
import { InMemoryGoalRepository } from "@/repositories/goal.repository";
import { InMemoryTransactionRepository } from "@/repositories/transaction.repository";
import type { Goal } from "@/schemas/goal.schema";
import { GoalService } from "@/services/goal.service";
import { LedgerService } from "@/services/ledger.service";
import { TransactionService } from "@/services/transaction.service";
import { useGoalCard } from "./use-goal-card";

const today = "2026-11-13";

const dentist: Goal = {
  id: "dentist",
  title: "Dentista",
  targetInCents: 80000,
  initialSavedInCents: 0,
  dueDate: "2026-12-20",
};

function renderCardHook(goals = new InMemoryGoalRepository([dentist])) {
  const clock = new FixedClock(today);
  const transactions = new InMemoryTransactionRepository();
  const transactionService = new TransactionService(
    transactions,
    new InMemoryEnvelopeRepository(),
    clock,
  );
  let nextId = 1;
  const { result } = renderHookWithServices(() => useGoalCard("dentist"), {
    goalService: new GoalService(goals, transactionService, clock),
    generateId: () => `new-${nextId++}`,
  });
  /** Digita o valor e toca em Guardar. */
  async function contribute(amountText: string) {
    act(() => result.current.actions.changeAmount(amountText));
    await act(() => result.current.actions.contribute());
  }
  return { result, goals, transactions, contribute };
}

describe("useGoalCard: aporte", () => {
  it("o aporte vira lançamento de hoje, que sai do saldo, e limpa o campo", async () => {
    const { result, transactions, contribute } = renderCardHook();

    await contribute("200");

    expect(result.current.view).toMatchObject({ amountText: "", errorText: null });
    const [contribution] = await transactions.list();
    expect(contribution).toMatchObject({
      kind: "saving",
      amountInCents: 20000,
      date: today,
      description: "Aporte: Dentista",
      goalId: "dentist",
    });
    expect(new LedgerService().accountBalanceInCents(await transactions.list(), 100000)).toBe(
      80000,
    );
  });

  it.each(["abc", "0", ""])("recusa o aporte %j e não grava nada", async (amountText) => {
    const { result, transactions, contribute } = renderCardHook();

    await contribute(amountText);

    expect(result.current.view.errorText).toBe(
      "O valor não parece certo. Use um formato como 120,50.",
    );
    expect(await transactions.list()).toEqual([]);
  });

  it("uma meta concluída ainda aceita aporte", async () => {
    const done = new InMemoryGoalRepository([{ ...dentist, initialSavedInCents: 80000 }]);
    const { transactions, contribute } = renderCardHook(done);

    await contribute("50");

    expect(await transactions.list()).toHaveLength(1);
  });
});

describe("useGoalCard: excluir meta", () => {
  it("a meta é excluída e os aportes continuam no financeiro", async () => {
    const { result, goals, transactions, contribute } = renderCardHook();
    await contribute("100");

    act(() => result.current.actions.remove());

    await waitFor(async () => expect(await goals.list()).toEqual([]));
    expect(await transactions.list()).toHaveLength(1);
  });
});
