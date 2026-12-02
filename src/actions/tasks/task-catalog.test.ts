import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../infra/clock";
import { createFakeTasksRepository } from "../../repositories/tasks";
import { TaskActions } from "./task-actions";
import { taskCatalog } from "./task-catalog";

const createTaskEntry = taskCatalog[0];

describe("catálogo de pendências", () => {
  it("só oferece actions que o grupo sabe executar", () => {
    const actions = new TaskActions({
      tasks: createFakeTasksRepository(),
      clock: createFixedClock("2026-11-13"),
    });

    expect(taskCatalog.filter((entry) => !actions.has(entry.name))).toEqual([]);
  });

  it("a pendência espera a confirmação em um cartão", () => {
    expect(createTaskEntry?.behavior).toBe("card");
  });

  it("a IA informa o trecho do prazo, o valor e o sentido, todos opcionais", () => {
    const parameters = Object.entries(createTaskEntry?.parameters ?? {}).map(
      ([name, parameter]) => [name, parameter.type, parameter.required],
    );

    expect(parameters).toEqual([
      ["dueText", "text", false],
      ["amount", "number", false],
      ["direction", "choice", false],
    ]);
  });

  it("o sentido do valor tem só as duas opções que a pendência aceita", () => {
    expect(createTaskEntry?.parameters.direction).toMatchObject({
      options: ["expense", "income"],
    });
  });
});
