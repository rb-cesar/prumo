import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { FixedClock } from "../../../../infra/fixed-clock";
import { InMemoryCycleClosingRepository } from "../../../../repositories/cycle-closing.repository";
import { InMemoryEnvelopeRepository } from "../../../../repositories/envelope.repository";
import { InMemoryOpeningBalanceRepository } from "../../../../repositories/opening-balance.repository";
import {
  InMemoryTaskRepository,
  type TaskRepository,
} from "../../../../repositories/task.repository";
import { InMemoryTransactionRepository } from "../../../../repositories/transaction.repository";
import { newTaskSchema } from "../../../../schemas/task.schema";
import { CycleService } from "../../../../services/cycle.service";
import { CycleSettlementService } from "../../../../services/cycle-settlement.service";
import { EnvelopeService } from "../../../../services/envelope.service";
import { OpeningBalanceService } from "../../../../services/opening-balance.service";
import { TaskService } from "../../../../services/task.service";
import { TaskStageChangeService } from "../../../../services/task-stage-change.service";
import { TransactionService } from "../../../../services/transaction.service";
import { type TasksPageDeps, useTasksPage } from "./use-tasks-page";

const today = "2026-11-13";
const currentCycle = new CycleService().containing(today);

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

function createDeps(tasks: TaskRepository): TasksPageDeps {
  let nextId = 1;
  const clock = new FixedClock(today);
  const envelopeRepository = new InMemoryEnvelopeRepository();
  const transactionService = new TransactionService(
    new InMemoryTransactionRepository(),
    envelopeRepository,
    clock,
  );
  const taskService = new TaskService(tasks, clock);
  return {
    cycleSettlementService: new CycleSettlementService(
      tasks,
      new InMemoryCycleClosingRepository(),
      taskService,
      clock,
    ),
    taskService,
    taskStageChangeService: new TaskStageChangeService(tasks, transactionService, clock),
    transactionService,
    envelopeService: new EnvelopeService(envelopeRepository),
    openingBalanceService: new OpeningBalanceService(new InMemoryOpeningBalanceRepository()),
    clock,
    generateId: () => `new-${nextId++}`,
  };
}

function renderPageHook(tasks: TaskRepository) {
  return renderHook(() => useTasksPage(createDeps(tasks)), { wrapper: createWrapper() });
}

function createFailingTasksRepository(): TaskRepository {
  const fail = async () => {
    throw new Error("banco indisponível");
  };
  return { list: fail, save: fail, remove: fail };
}

const emptyForm = {
  title: "Pagar a internet",
  dueDate: "",
  dueTime: "",
  priority: "medium",
  placement: "cycle",
  amountText: "",
  direction: "expense",
} as const;

describe("useTasksPage", () => {
  it("começa carregando e depois mostra as tarefas do ciclo", async () => {
    const tasks = new InMemoryTaskRepository([
      newTaskSchema.parse({ id: "a", title: "Pagar conta de luz", cycleStart: currentCycle.start }),
    ]);

    const { result } = renderPageHook(tasks);

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({
      status: "ready",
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
    expect(result.current.state).toMatchObject({ rows: [], counts: { cycle: 0, backlog: 0 } });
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
    expect(result.current.state).toMatchObject({ counts: { cycle: 0, backlog: 1 } });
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
      expect(result.current.state).toMatchObject({ counts: { todo: 0, done: 1 } }),
    );
  });

  it("puxa uma tarefa do backlog para o ciclo", async () => {
    const tasks = new InMemoryTaskRepository([newTaskSchema.parse({ id: "a", title: "Pagar" })]);
    const { result } = renderPageHook(tasks);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.pullToCycle("a"));

    await waitFor(() =>
      expect(result.current.state).toMatchObject({ counts: { cycle: 1, backlog: 0 } }),
    );
  });

  it("cria uma tarefa no ciclo com valor a pagar", async () => {
    const tasks = new InMemoryTaskRepository();
    const { result } = renderPageHook(tasks);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.create({ ...emptyForm, amountText: "119,90" });
    });

    expect(outcome).toEqual({ ok: true });
    expect((await tasks.list())[0]?.money?.amountInCents).toBe(11990);
  });

  it("recusa criar sem título e avisa o motivo", async () => {
    const { result } = renderPageHook(new InMemoryTaskRepository());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.create({ ...emptyForm, title: "   " });
    });

    expect(outcome).toEqual({ ok: false, reason: "title-required" });
  });

  it("recusa criar com um valor que não é número", async () => {
    const { result } = renderPageHook(new InMemoryTaskRepository());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.create({ ...emptyForm, amountText: "abc" });
    });

    expect(outcome).toEqual({ ok: false, reason: "amount-not-a-number" });
  });

  it("cria uma tarefa com prazo e horário", async () => {
    const tasks = new InMemoryTaskRepository();
    const { result } = renderPageHook(tasks);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.create({
        ...emptyForm,
        dueDate: "2026-11-14",
        dueTime: "20:30",
      });
    });

    expect(outcome).toEqual({ ok: true });
    expect((await tasks.list())[0]).toMatchObject({
      dueDate: "2026-11-14",
      dueTime: "20:30",
    });
  });

  it("recusa horário sem prazo e avisa o motivo", async () => {
    const tasks = new InMemoryTaskRepository();
    const { result } = renderPageHook(tasks);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.create({ ...emptyForm, dueTime: "20:30" });
    });

    expect(outcome).toEqual({ ok: false, reason: "time-needs-due-date" });
    expect(await tasks.list()).toEqual([]);
  });

  it("recusa valor zero do mesmo jeito que um texto sem número", async () => {
    const { result } = renderPageHook(new InMemoryTaskRepository());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.actions.create({ ...emptyForm, amountText: "0" });
    });

    expect(outcome).toEqual({ ok: false, reason: "amount-not-a-number" });
  });
});
