import { describe, expect, it } from "vitest";
import { envelopeSchema } from "../../../schemas/envelope.schema";
import { type NewTaskInput, newTaskSchema, type Task } from "../../../schemas/task.schema";
import { newTransactionSchema } from "../../../schemas/transaction.schema";
import {
  type TaskCompletion,
  TaskCompletionService,
} from "../../../services/task-completion.service";
import { CompletionSheet } from "./completion-sheet";

const today = "2026-11-13";

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

function makeTask(overrides: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({ id: "task-1", title: "Fazer a feira da semana", ...overrides });
}

function expenseTask(envelopeId: string | null, amountInCents = 18420): Task {
  return makeTask({ money: { amountInCents, direction: "expense", envelopeId } });
}

function completionOf(task: Task): TaskCompletion {
  const completion = new TaskCompletionService().of(task);
  if (completion === null) throw new Error("a tarefa de teste devia ter valor");
  return completion;
}

describe("CompletionSheet.toPreview", () => {
  const spentBefore = newTransactionSchema.parse({
    id: "tx-old",
    kind: "expense",
    amountInCents: 90000,
    date: "2026-11-02",
    description: "Supermercado",
    envelopeId: "groceries",
  });
  const context = {
    envelopes: [groceries],
    transactions: [spentBefore],
    openingBalanceInCents: 420000,
  };

  it("mostra o envelope depois de lançar, com a situação", () => {
    const preview = new CompletionSheet(completionOf(expenseTask("groceries"))).toPreview(
      context,
      null,
      today,
    );

    expect(preview).toEqual({
      kind: "expense",
      envelopeName: "Mercado",
      afterText: "R$ 1.084 de R$ 1.100",
      fillRatio: 108420 / 110000,
      status: "near-limit",
    });
  });

  it("usa o envelope escolhido na folha quando a tarefa não tem um", () => {
    const preview = new CompletionSheet(completionOf(expenseTask(null))).toPreview(
      context,
      "groceries",
      today,
    );

    expect(preview).toMatchObject({ kind: "expense", envelopeName: "Mercado" });
  });

  it("sem envelope escolhido, não mostra o efeito", () => {
    expect(
      new CompletionSheet(completionOf(expenseTask(null))).toPreview(context, null, today),
    ).toBeNull();
  });

  it("na receita, mostra o saldo em conta antes e depois", () => {
    const received = makeTask({
      money: { amountInCents: 60000, direction: "income", envelopeId: null },
    });

    const preview = new CompletionSheet(completionOf(received)).toPreview(context, null, today);

    expect(preview).toEqual({
      kind: "income",
      balanceNowText: "R$ 3.300,00",
      balanceAfterText: "R$ 3.900,00",
    });
  });
});
