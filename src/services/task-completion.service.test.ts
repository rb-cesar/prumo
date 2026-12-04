import { describe, expect, it } from "vitest";
import { type NewTaskInput, newTaskSchema, type Task } from "../schemas/task.schema";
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
