/* Tarefas e milestones de exemplo, como a API os devolve. */

import type { MilestoneSummary } from "@prumo/shared/schemas/milestone.schema";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import { today } from "./freeze-day";

/** Uma tarefa aberta, sem prazo nem valor. */
export function listedTask(overrides: Partial<ListedTask> = {}): ListedTask {
  return {
    id: "task-1",
    title: "Pagar conta de luz",
    status: "open",
    priority: "medium",
    dueDate: null,
    dueTime: null,
    milestoneId: null,
    money: null,
    closedDate: null,
    overdueDays: null,
    isForToday: false,
    inCalendar: false,
    ...overrides,
  };
}

export const dueTodayTask = (overrides: Partial<ListedTask> = {}) =>
  listedTask({ dueDate: today, isForToday: true, ...overrides });

export function milestoneSummary(overrides: Partial<MilestoneSummary> = {}): MilestoneSummary {
  return {
    id: "milestone-1",
    title: "Reforma do quarto",
    dueDate: null,
    closedDate: null,
    taskCount: 0,
    closedCount: 0,
    progress: 0,
    expense: null,
    income: null,
    ...overrides,
  };
}
