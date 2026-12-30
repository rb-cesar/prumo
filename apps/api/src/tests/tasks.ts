import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { Task } from "@prumo/shared/schemas/task.schema";
import type { TaskAgenda } from "../services/task-agenda.service.ts";

export const task = (changes: Partial<Task> = {}): Task => ({
  id: crypto.randomUUID(),
  title: "Tarefa",
  status: changes.closedDate == null ? "open" : "closed",
  priority: "medium",
  dueDate: null,
  dueTime: null,
  milestoneId: null,
  money: null,
  closedDate: null,
  ...changes,
});

export const milestone = (changes: Partial<Milestone> = {}): Milestone => ({
  id: crypto.randomUUID(),
  title: "Reforma do quarto",
  dueDate: null,
  closedDate: null,
  ...changes,
});

/** Para os testes que não têm Google Agenda. */
export const NO_AGENDA: TaskAgenda = {
  requireReady: async () => {},
  sync: async () => {},
  remove: async () => {},
  taskIds: async () => new Set(),
};
