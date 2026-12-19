import { describe, expect, it } from "vitest";
import { envelopeSchema } from "../schemas/envelope.schema";
import { type NewTaskInput, newTaskSchema, type Task } from "../schemas/task.schema";
import { newTransactionSchema } from "../schemas/transaction.schema";
import { type TaskCompletion, TaskCompletionService } from "./task-completion.service";

const today = "2026-11-13";
const service = new TaskCompletionService();

function makeTask(overrides: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({ id: "task-1", title: "Fazer a feira da semana", ...overrides });
}

function expenseTask(envelopeId: string | null, amountInCents = 18420): Task {
  return makeTask({ money: { amountInCents, direction: "expense", envelopeId } });
}

function completionOf(task: Task): TaskCompletion {
  const completion = service.of(task);
  if (completion === null) throw new Error("a tarefa de teste devia ter valor");
  return completion;
}

describe("TaskCompletionService.of", () => {
  it("não existe para tarefa sem valor", () => {
    expect(service.of(makeTask())).toBeNull();
  });
});

describe("TaskCompletionService.toTransaction", () => {
  it("gera o gasto com o valor, o título, o dia de hoje e o vínculo com a tarefa", () => {
    const transaction = service.toTransaction(completionOf(expenseTask("groceries")), {
      id: "tx-1",
      today,
      envelopeId: null,
    });

    expect(transaction).toEqual({
      id: "tx-1",
      kind: "expense",
      amountInCents: 18420,
      date: today,
      description: "Fazer a feira da semana",
      envelopeId: "groceries",
      taskId: "task-1",
      goalId: null,
    });
  });

  it("usa o envelope escolhido quando a tarefa ainda não tinha um", () => {
    const transaction = service.toTransaction(completionOf(expenseTask(null)), {
      id: "tx-1",
      today,
      envelopeId: "groceries",
    });

    expect(transaction.envelopeId).toBe("groceries");
  });

  it("recusa gasto sem envelope", () => {
    const build = () =>
      service.toTransaction(completionOf(expenseTask(null)), {
        id: "tx-1",
        today,
        envelopeId: null,
      });

    expect(build).toThrowError();
  });

  it("gera receita sem envelope, mesmo se um envelope for passado", () => {
    const received = makeTask({
      money: { amountInCents: 60000, direction: "income", envelopeId: null },
    });

    const transaction = service.toTransaction(completionOf(received), {
      id: "tx-2",
      today,
      envelopeId: "groceries",
    });

    expect([transaction.kind, transaction.envelopeId]).toEqual(["income", null]);
  });
});

describe("TaskCompletionService.effectOn", () => {
  const groceries = envelopeSchema.parse({
    id: "groceries",
    name: "Mercado",
    budgetInCents: 110000,
    isFixed: false,
  });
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

  it("no gasto, soma ao que o envelope já gastou no mês e diz a situação", () => {
    const effect = service.effectOn(completionOf(expenseTask("groceries")), context, null, today);

    expect(effect).toEqual({
      kind: "expense",
      envelope: groceries,
      spentAfterInCents: 108420,
      status: "near-limit",
    });
  });

  it("usa o envelope escolhido quando a tarefa não tem um", () => {
    const effect = service.effectOn(completionOf(expenseTask(null)), context, "groceries", today);

    expect(effect).toMatchObject({ kind: "expense", envelope: groceries });
  });

  it("sem envelope escolhido, não há efeito a mostrar", () => {
    expect(service.effectOn(completionOf(expenseTask(null)), context, null, today)).toBeNull();
  });

  it("na receita, dá o saldo em conta antes e depois", () => {
    const received = makeTask({
      money: { amountInCents: 60000, direction: "income", envelopeId: null },
    });

    expect(service.effectOn(completionOf(received), context, null, today)).toEqual({
      kind: "income",
      balanceNowInCents: 330000,
      balanceAfterInCents: 390000,
    });
  });
});
