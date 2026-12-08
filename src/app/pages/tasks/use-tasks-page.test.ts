import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DatedTask } from "@/controllers/task.controller";
import { type NewTaskInput, newTaskSchema, type Task } from "@/schemas/task.schema";
import { freezeDay, today } from "@/tests/freeze-day";
import { savedTasks, seedTasks } from "@/tests/records";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { testAppDatabase } from "@/tests/test-app-database";
import { taskRowView, useTasksPage } from "./use-tasks-page";

/** O domingo em que o ciclo de hoje começa. */
const cycleStart = "2026-11-08";

async function renderPageHook(tasks: Task[] = []) {
  freezeDay();
  await seedTasks(tasks);
  return renderHookWithQuery(() => useTasksPage());
}

function makeTask(
  overrides: Partial<NewTaskInput> = {},
  overdueDays: number | null = null,
): DatedTask {
  const task = newTaskSchema.parse({ id: "task-1", title: "Pagar conta de luz", ...overrides });
  return { ...task, overdueDays };
}

describe("useTasksPage", () => {
  it("começa carregando e depois mostra as tarefas do ciclo", async () => {
    const { result } = await renderPageHook([
      newTaskSchema.parse({ id: "a", title: "Pagar conta de luz", cycleStart }),
    ]);

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      cycleLabel: "8 a 14 nov",
      rows: [{ title: "Pagar conta de luz" }],
    });
  });

  it("mostra o erro quando a lista não carrega", async () => {
    const failing = vi
      .spyOn(testAppDatabase, "queryAll")
      .mockRejectedValue(new Error("banco indisponível"));
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("error"));
    failing.mockRestore();
  });

  it("mostra a lista vazia, sem erro, quando não há tarefas", async () => {
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ rows: [], counts: { cycle: 0, backlog: 0 } });
  });

  it("devolve ao backlog, na carga, o que sobrou de um ciclo que acabou", async () => {
    const leftover = newTaskSchema.parse({
      id: "old",
      title: "Sobrou",
      cycleStart: "2026-11-01",
      stage: "doing",
    });

    const { result } = await renderPageHook([leftover]);

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ counts: { cycle: 0, backlog: 1 } });
    expect((await savedTasks())[0]?.cycleStart).toBeNull();
  });

  it("conclui a tarefa ao tocar no círculo", async () => {
    const { result } = await renderPageHook([
      newTaskSchema.parse({ id: "a", title: "Pagar", cycleStart }),
    ]);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.toggleDone("a"));

    await waitFor(() =>
      expect(result.current.view).toMatchObject({ counts: { todo: 0, done: 1 } }),
    );
  });

  it("puxa uma tarefa do backlog para o ciclo", async () => {
    const { result } = await renderPageHook([newTaskSchema.parse({ id: "a", title: "Pagar" })]);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.pullToCycle("a"));

    await waitFor(() =>
      expect(result.current.view).toMatchObject({ counts: { cycle: 1, backlog: 0 } }),
    );
  });

  it("abre e fecha a folha de detalhes de uma tarefa", async () => {
    const { result } = await renderPageHook();
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.openDetail("a"));
    expect(result.current.state.openSheet).toEqual({ kind: "detail", taskId: "a" });

    act(() => result.current.controls.closeSheet());
    expect(result.current.state.openSheet).toBeNull();
  });
});

describe("taskRowView", () => {
  it("mostra o atraso, a prioridade alta e o valor a pagar", () => {
    const late = makeTask(
      {
        dueDate: "2026-11-11",
        priority: "high",
        money: { amountInCents: 18740, direction: "expense", envelopeId: null },
      },
      2,
    );

    const view = taskRowView(late, today);

    expect(view.chips).toEqual([
      { text: "Atrasada 2 dias", tone: "neg" },
      { text: "Alta", tone: "near" },
    ]);
    expect(view.money).toEqual({ amountText: "R$ 187,40", label: "a pagar", direction: "expense" });
  });

  it("destaca o prazo de hoje sem chamá-lo de atraso", () => {
    const view = taskRowView(makeTask({ dueDate: today }), today);

    expect(view.chips).toEqual([{ text: "Hoje", tone: "near" }]);
  });

  it("mostra o horário junto do dia, e não no atraso", () => {
    const todayAtNight = makeTask({ dueDate: today, dueTime: "20:30" });
    const late = makeTask({ dueDate: "2026-11-11", dueTime: "09:00" }, 2);

    expect(taskRowView(todayAtNight, today).chips).toEqual([
      { text: "Hoje · 20:30", tone: "near" },
    ]);
    expect(taskRowView(late, today).chips).toEqual([{ text: "Atrasada 2 dias", tone: "neg" }]);
  });

  it("esconde prazo e prioridade quando a tarefa está feita", () => {
    const done = makeTask({
      dueDate: "2026-11-11",
      priority: "high",
      stage: "done",
      doneDate: today,
    });

    const view = taskRowView(done, today);

    expect([view.isDone, view.chips]).toEqual([true, []]);
  });

  it("troca o rótulo do valor quando a tarefa está feita", () => {
    const received = makeTask({
      money: { amountInCents: 60000, direction: "income", envelopeId: null },
      stage: "done",
      doneDate: today,
    });

    expect(taskRowView(received, today).money?.label).toBe("recebido");
  });
});
