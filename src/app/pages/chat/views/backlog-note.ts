import type { TaskScope } from "../../../../schemas/task.schema";
import { AgendaService } from "../../../../services/agenda.service";

const agendaService = new AgendaService();

type BacklogNoteInput = { placement: TaskScope; dueDate: string | null };

/**
 * A nota do cartão de tarefa quando ela vai para o backlog. É informativa: não desmarca nem bloqueia.
 * Quem decide se a tarefa aparece em Hoje é o `AgendaService`.
 */
export class BacklogNote {
  private readonly placement: TaskScope;
  private readonly dueDate: string | null;
  private readonly today: string;

  constructor(input: BacklogNoteInput, today: string) {
    this.placement = input.placement;
    this.dueDate = input.dueDate;
    this.today = today;
  }

  /** `null` quando a tarefa vai para o ciclo: não há nada a avisar. */
  get text(): string | null {
    if (this.placement === "cycle") return null;
    return agendaService.isDueSoon(this.dueDate, this.today)
      ? "Vai para o backlog, mas aparece em Hoje por causa do prazo."
      : "Vai para o backlog e não aparece em Hoje até você puxá-la para o ciclo.";
  }
}
