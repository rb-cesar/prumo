import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InMemoryTaskRepository, type TaskRepository } from "@/repositories/task.repository";
import { type NewTaskInput, newTaskSchema, type Task } from "@/schemas/task.schema";
import { CycleService } from "@/services/cycle.service";
import { renderTasksHook, today } from "./tasks.test-helpers";
import { taskRowView, useTasksPage } from "./use-tasks-page";

const currentCycle = new CycleService().containing(today);

function renderPageHook(tasks: TaskRepository) {
  return renderTasksHook(() => useTasksPage(), tasks);
}

function createFailingTasksRepository(): TaskRepository {
  const fail = async () => {
    throw new Error("banco indisponível");
  };
  return { list: fail, save: fail, remove: fail };
}

function makeTask(overrides: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({ id: "task-1", title: "Pagar conta de luz", ...overrides });
}

describe("useTasksPage", () => {
  it("começa carregando e depois mostra as tarefas do ciclo", async () => {
    const tasks = new InMemoryTaskRepository([
      newTaskSchema.parse({ id: "a", title: "Pagar conta de luz", cycleStart: currentCycle.start }),
    ]);

    const { result } = renderPageHook(tasks);

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      cycleLabel: "8 a 14 nov",
      rows: [{ title: "Pagar conta de luz" }],
    });
  });

  it("mostra o erro quando a lista não carrega", async () => {
    const { result } = renderPageHook(createFailingTasksRepository());

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("mostra a lista vazia, sem erro, quando não há tarefas", async () => {
    const { result } = renderPageHook(new InMemoryTaskRepository());

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ rows: [], counts: { cycle: 0, backlog: 0 } });
  });

  it("devolve ao backlog, na carga, o que sobrou de um ciclo que acabou", async () => {
    const lastWeek = new CycleService().containing("2026-11-03");
    const leftover = newTaskSchema.parse({
      id: "old",
      title: "Sobrou",
      cycleStart: lastWeek.start,
      stage: "doing",
    });
    const tasks = new InMemoryTaskRepository([leftover]);

    const { result } = renderPageHook(tasks);

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ counts: { cycle: 0, backlog: 1 } });
    expect((await tasks.list())[0]?.cycleStart).toBeNull();
  });

  it("conclui a tarefa ao tocar no círculo", async () => {
    const tasks = new InMemoryTaskRepository([
      newTaskSchema.parse({ id: "a", title: "Pagar", cycleStart: currentCycle.start }),
    ]);
    const { result } = renderPageHook(tasks);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.toggleDone("a"));

    await waitFor(() =>
      expect(result.current.view).toMatchObject({ counts: { todo: 0, done: 1 } }),
    );
  });

  it("puxa uma tarefa do backlog para o ciclo", async () => {
    const tasks = new InMemoryTaskRepository([newTaskSchema.parse({ id: "a", title: "Pagar" })]);
    const { result } = renderPageHook(tasks);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.pullToCycle("a"));

    await waitFor(() =>
      expect(result.current.view).toMatchObject({ counts: { cycle: 1, backlog: 0 } }),
    );
  });

  it("abre e fecha a folha de detalhes de uma tarefa", async () => {
    const { result } = renderPageHook(new InMemoryTaskRepository());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.openDetail("a"));
    expect(result.current.state.openSheet).toEqual({ kind: "detail", taskId: "a" });

    act(() => result.current.controls.closeSheet());
    expect(result.current.state.openSheet).toBeNull();
  });
});

describe("taskRowView", () => {
  it("mostra o atraso, a prioridade alta e o valor a pagar", () => {
    const late = makeTask({
      dueDate: "2026-11-11",
      priority: "high",
      money: { amountInCents: 18740, direction: "expense", envelopeId: null },
    });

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
    const late = makeTask({ dueDate: "2026-11-11", dueTime: "09:00" });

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
