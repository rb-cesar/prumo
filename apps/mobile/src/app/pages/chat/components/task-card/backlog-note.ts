import type { TaskScope } from "@/schemas/task.schema";

type BacklogNoteInput = { placement: TaskScope; isDueSoon: boolean };

/**
 * A nota do cartão de tarefa quando ela vai para o backlog. É informativa: não desmarca nem bloqueia.
 * `null` quando vai para o ciclo.
 */
export function backlogNoteText({ placement, isDueSoon }: BacklogNoteInput): string | null {
  if (placement === "cycle") return null;
  return isDueSoon
    ? "Vai para o backlog, mas aparece em Hoje por causa do prazo."
    : "Vai para o backlog e não aparece em Hoje até você puxá-la para o ciclo.";
}
