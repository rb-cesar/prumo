import { describe, expect, it } from "vitest";
import { Envelope } from "../../domain/finance/envelope";
import { Ledger } from "../../domain/finance/ledger";
import { Transaction } from "../../domain/finance/transaction";
import { type NewTaskInput, Task } from "../../domain/tasks/task";
import { TaskCompletion } from "../../domain/tasks/task-completion";
import { CompletionSheet } from "./completion-preview";

const today = "2026-11-13";

const groceries = Envelope.fromRecord({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

function makeTask(overrides: Partial<NewTaskInput> = {}): Task {
  return Task.create({ id: "task-1", title: "Fazer a feira da semana", ...overrides });
}

function expenseTask(envelopeId: string | null, amountInCents = 18420): Task {
  return makeTask({ money: { amountInCents, direction: "expense", envelopeId } });
}

function completionOf(task: Task): TaskCompletion {
  const completion = TaskCompletion.of(task);
  if (completion === null) throw new Error("a pendência de teste devia ter valor");
  return completion;
}

describe("CompletionSheet.toPreview", () => {
  const spentBefore = Transaction.create({
    id: "tx-old",
    kind: "expense",
    amountInCents: 90000,
    date: "2026-11-02",
    description: "Supermercado",
    envelopeId: "groceries",
  });
  const context = {
    envelopes: [groceries],
    ledger: new Ledger([spentBefore]),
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

  it("usa o envelope escolhido na folha quando a pendência não tem um", () => {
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
