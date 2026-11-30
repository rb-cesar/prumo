import { describe, expect, it } from "vitest";
import { type NewTaskInput, Task } from "./task";
import { TaskCompletion } from "./task-completion";

const today = "2026-11-13";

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

describe("TaskCompletion.of", () => {
  it("não existe para pendência sem valor", () => {
    expect(TaskCompletion.of(makeTask())).toBeNull();
  });
});

describe("TaskCompletion.toTransaction", () => {
  it("gera o gasto com o valor, o título, o dia de hoje e o vínculo com a pendência", () => {
    const transaction = completionOf(expenseTask("groceries")).toTransaction({
      id: "tx-1",
      today,
      envelopeId: null,
    });

    expect(transaction.toRecord()).toEqual({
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

  it("usa o envelope escolhido quando a pendência ainda não tinha um", () => {
    const transaction = completionOf(expenseTask(null)).toTransaction({
      id: "tx-1",
      today,
      envelopeId: "groceries",
    });

    expect(transaction.envelopeId).toBe("groceries");
  });

  it("recusa gasto sem envelope", () => {
    const build = () =>
      completionOf(expenseTask(null)).toTransaction({ id: "tx-1", today, envelopeId: null });

    expect(build).toThrowError();
  });

  it("gera receita sem envelope, mesmo se um envelope for passado", () => {
    const received = makeTask({
      money: { amountInCents: 60000, direction: "income", envelopeId: null },
    });

    const transaction = completionOf(received).toTransaction({
      id: "tx-2",
      today,
      envelopeId: "groceries",
    });

    expect([transaction.kind, transaction.envelopeId]).toEqual(["income", null]);
  });
});
