import type { Task } from "@prumo/shared/schemas/task.schema";

export const task = (changes: Partial<Task> = {}): Task => ({
  id: crypto.randomUUID(),
  title: "Tarefa",
  stage: "todo",
  priority: "medium",
  dueDate: null,
  dueTime: null,
  cycleStart: null,
  money: null,
  doneDate: null,
  ...changes,
});
