import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../infra/clock";
import { createFakeTasksRepository } from "../../repositories/tasks";
import { createFakeTransactionsRepository } from "../../repositories/transactions";
import { TaskActions } from "./task-actions";
import { taskCatalog } from "./task-catalog";

const createTaskEntry = taskCatalog[0];

describe("catálogo de tarefas", () => {
  it("só oferece actions que o grupo sabe executar", () => {
    const actions = new TaskActions({
      tasks: createFakeTasksRepository(),
      transactions: createFakeTransactionsRepository(),
      clock: createFixedClock("2026-11-13"),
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
