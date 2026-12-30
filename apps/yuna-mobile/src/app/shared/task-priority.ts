import type { TaskPriority } from "@prumo/shared/schemas/task.schema";

/** As prioridades como as telas as oferecem e escrevem. */
export const PRIORITY_OPTIONS: ReadonlyArray<{ value: TaskPriority; label: string }> = [
  { value: "high", label: "Alta" },
  { value: "medium", label: "Média" },
  { value: "low", label: "Baixa" },
];

export function priorityLabel(priority: TaskPriority): string {
  return PRIORITY_OPTIONS.find(({ value }) => value === priority)?.label ?? "";
}
