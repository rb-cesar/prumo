import { describe, expect, it } from "vitest";
import { FixedClock } from "../../infra/fixed-clock";
import { InMemoryEnvelopeRepository } from "../../repositories/envelope.repository";
import { createFakeTasksRepository } from "../../repositories/tasks";
import { InMemoryTransactionRepository } from "../../repositories/transaction.repository";
import { TransactionService } from "../../services/transaction.service";
import { TaskActions } from "./task-actions";
import { taskCatalog } from "./task-catalog";

const createTaskEntry = taskCatalog[0];

describe("catálogo de tarefas", () => {
  it("só oferece actions que o grupo sabe executar", () => {
    const clock = new FixedClock("2026-11-13");
    const transactionService = new TransactionService(
      new InMemoryTransactionRepository(),
      new InMemoryEnvelopeRepository(),
      clock,
    );
    const actions = new TaskActions({
      tasks: createFakeTasksRepository(),
      transactionService,
      clock,
    });

    expect(taskCatalog.filter((entry) => !actions.has(entry.name))).toEqual([]);
  });

  it("a tarefa espera a confirmação em um cartão", () => {
    expect(createTaskEntry?.behavior).toBe("card");
  });

  it("a IA informa os dias, a hora, o valor, o sentido e se já foi feita, todos opcionais", () => {
    const parameters = Object.entries(createTaskEntry?.parameters ?? {}).map(
      ([name, parameter]) => [name, parameter.type, parameter.required],
    );

    expect(parameters).toEqual([
      ["days", "number", false],
      ["time", "text", false],
      ["amount", "number", false],
      ["direction", "choice", false],
      ["done", "boolean", false],
    ]);
  });

  it("o sentido do valor tem só as duas opções que a tarefa aceita", () => {
    expect(createTaskEntry?.parameters.direction).toMatchObject({
      options: ["expense", "income"],
    });
  });
});
