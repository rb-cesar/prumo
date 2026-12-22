/* Tarefas de exemplo, como a API as devolve. */

import type {
  ListedTask,
  TaskBoardResponse,
  TaskCompletion,
} from "@prumo/shared/schemas/task.schema";
import { today } from "./freeze-day";

/** O ciclo de hoje. */
export const cycle: TaskBoardResponse["cycle"] = {
  start: "2026-11-08",
  end: "2026-11-14",
  label: "8 a 14 nov",
  plannedCount: 0,
  doneCount: 0,
  doneRatio: 0,
  daysLeft: 1,
};

/** Uma tarefa a fazer no ciclo de hoje, sem prazo nem valor. */
export function listedTask(overrides: Partial<ListedTask> = {}): ListedTask {
  return {
    id: "task-1",
    title: "Pagar conta de luz",
    stage: "todo",
    priority: "medium",
    dueDate: null,
    dueTime: null,
    cycleStart: cycle.start,
    money: null,
    doneDate: null,
    overdueDays: null,
    cycleLabel: cycle.label,
    ...overrides,
  };
}

export const backlogTask = (overrides: Partial<ListedTask> = {}) =>
  listedTask({ cycleStart: null, cycleLabel: null, ...overrides });

/** A resposta de `GET /tasks` com estas tarefas. */
export function taskBoardOf(
  tasks: ListedTask[],
  overrides: Partial<TaskBoardResponse> = {},
): TaskBoardResponse {
  return {
    today,
    cycle,
    tasks,
    agenda: { focusTaskIds: [], upcomingTaskIds: [], amountDueSoonInCents: 0 },
    ...overrides,
  };
}

/** A resposta de `GET /tasks/:id/completion` para um gasto de R$ 184,20 no Mercado. */
export function expenseCompletion(overrides: Partial<TaskCompletion> = {}): TaskCompletion {
  return {
    taskId: "task-1",
    title: "Pagar conta de luz",
    direction: "expense",
    amountInCents: 18420,
    envelopeIdFromTask: "groceries",
    balance: null,
    envelopes: [
      {
        id: "groceries",
        name: "Mercado",
        budgetInCents: 110000,
        spentAfterInCents: 18420,
        status: "ok",
      },
    ],
    ...overrides,
  };
}
