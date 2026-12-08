import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderHookWithServices } from "@/app/render-with-services.test-helpers";
import { FixedClock } from "@/infra/fixed-clock";
import { InMemoryEnvelopeRepository } from "@/repositories/envelope.repository";
import { InMemoryGoalRepository } from "@/repositories/goal.repository";
import { InMemoryTransactionRepository } from "@/repositories/transaction.repository";
import { GoalService } from "@/services/goal.service";
import { TransactionService } from "@/services/transaction.service";
import { type NewGoalForm, useNewGoalSheet } from "./use-new-goal-sheet";

const filledForm: NewGoalForm = {
  title: "Notebook",
  targetText: "4.000,00",
  initialSavedText: "",
  dueDate: "2026-12-30",
};

/** Preenche a folha e toca em Salvar. */
async function submitSheet(form: NewGoalForm) {
  const clock = new FixedClock("2026-11-13");
  const goals = new InMemoryGoalRepository();
  const transactionService = new TransactionService(
    new InMemoryTransactionRepository(),
    new InMemoryEnvelopeRepository(),
    clock,
  );
  const onClose = vi.fn();
  const { result } = renderHookWithServices(() => useNewGoalSheet({ onClose }), {
    goalService: new GoalService(goals, transactionService, clock),
    generateId: () => "new-id",
  });
  act(() => {
    for (const field of Object.keys(form) as Array<keyof NewGoalForm>) {
      result.current.actions.change(field, form[field]);
    }
  });
  await act(() => result.current.actions.submit());
  return { result, goals, onClose };
}

describe("useNewGoalSheet", () => {
  it("cria a meta e fecha a folha", async () => {
    const { goals, onClose } = await submitSheet(filledForm);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await goals.list()).toEqual([
      {
        id: "new-id",
        title: "Notebook",
        targetInCents: 400000,
        initialSavedInCents: 0,
        dueDate: "2026-12-30",
      },
    ]);
  });

  it("guarda o valor que a pessoa já tem", async () => {
    const { goals } = await submitSheet({ ...filledForm, initialSavedText: "1.500,50" });

    expect((await goals.list())[0]?.initialSavedInCents).toBe(150050);
  });

  it.each([
    ["título vazio", { title: " " }, "Escreva o nome da meta."],
    ["valor que não é número", { targetText: "abc" }, "O valor da meta não parece certo."],
    ["valor zero", { targetText: "0" }, "O valor da meta não parece certo."],
    ["valor inicial que não é número", { initialSavedText: "x" }, "O valor que você já tem"],
    ["prazo vazio", { dueDate: "" }, "Escolha o prazo da meta."],
    ["prazo no passado", { dueDate: "2026-11-12" }, "O prazo precisa ser hoje ou depois."],
  ])("recusa %s, avisa e não grava nada", async (_name, change, message) => {
    const { result, goals, onClose } = await submitSheet({ ...filledForm, ...change });

    expect(result.current.view.errorText).toContain(message);
    expect(onClose).not.toHaveBeenCalled();
    expect(await goals.list()).toEqual([]);
  });
});
