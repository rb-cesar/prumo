import type { TaskScope } from "@/schemas/task.schema";
import { AgendaService } from "@/services/agenda.service";

const agendaService = new AgendaService();

type BacklogNoteInput = { placement: TaskScope; dueDate: string | null };

/**
 * A nota do cartão de tarefa quando ela vai para o backlog. É informativa: não desmarca nem bloqueia.
 * Quem decide se a tarefa aparece em Hoje é o `AgendaService`. `null` quando vai para o ciclo.
 */
export function backlogNoteText(
  { placement, dueDate }: BacklogNoteInput,
  today: string,
): string | null {
  if (placement === "cycle") return null;
  return agendaService.isDueSoon(dueDate, today)
    ? "Vai para o backlog, mas aparece em Hoje por causa do prazo."
    : "Vai para o backlog e não aparece em Hoje até você puxá-la para o ciclo.";
}
