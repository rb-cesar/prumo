import { describe, expect, it } from "vitest";
import type { NewFlowTask } from "../../../ports/task-actions.ts";
import { taskAction } from "./task.action.ts";

const input = { titulo: "Pagar luz", valor: 80.5, prazo: "2026-12-23" };

async function run(settings: unknown) {
  const created: NewFlowTask[] = [];
  const tasks = { create: async (task: NewFlowTask) => void created.push(task) };
  const result = await taskAction.run({
    settings: taskAction.settings.parse(settings),
    input,
    stepId: "passo",
    taskId: null,
    isResuming: false,
    argumentNames: [],
    tools: { tasks } as never,
  });
  return { result, created };
}

const create = { operation: "create", target: { from: "flow" }, value: null };

describe("Action de Tarefa: criar", () => {
  it("mistura texto e dados no título, com data e número como se leem", async () => {
    const { created } = await run({
      ...create,
      title: {
        from: "template",
        parts: [
          { field: "titulo", kind: "text" },
          { text: " até " },
          { field: "prazo", kind: "date" },
          { text: " por R$ " },
          { field: "valor", kind: "number" },
        ],
      },
      amount: { from: "field", name: "valor" },
    });

    expect(created).toEqual([
      {
        id: "passo",
        title: "Pagar luz até 23/12/2026 por R$ 80,5",
        milestoneId: null,
        dueDate: null,
        money: { amountInCents: 8050, direction: "expense" },
        eventId: null,
      },
    ]);
  });

  it("não pede tarefa do fluxo, e só com valor mexe em dinheiro", () => {
    const settings = taskAction.settings.parse({
      ...create,
      title: { from: "fixed", value: "Oi" },
    });

    expect((taskAction.needsTask as (value: typeof settings) => boolean)(settings)).toBe(false);
    expect(taskAction.touchesMoney(settings)).toBe(false);
    expect(taskAction.isMissingText(settings)).toBe(false);
  });

  it("falha sem título", async () => {
    const { result, created } = await run({ ...create, title: { from: "field", name: "nada" } });

    expect(result).toMatchObject({ kind: "fail", reason: "missing-title" });
    expect(created).toEqual([]);
  });

  it("aceita a ação guardada antes de existir o criar", () => {
    const old = { operation: "complete", target: { from: "flow" }, value: null };

    expect(taskAction.settings.parse(old)).toMatchObject({ title: null, milestoneId: null });
  });
});
