import type { Task, TaskRefusal } from "@prumo/shared/schemas/task.schema";
import { ValidationError } from "../helpers/application-error.ts";
import { eventReference } from "../helpers/calendar-reference.ts";
import type { Clock } from "../infra/clock.ts";
import type {
  CalendarLinkRepository,
  MirroredEvent,
} from "../repositories/calendar-link.repository.ts";
import type { CalendarService } from "./calendar.service.ts";

/** A agenda principal da conta. */
const MAIN_CALENDAR = "primary";
const DURATION_IN_MINUTES = 60;

/** O evento de cada tarefa na agenda, como o `TaskService` o usa. */
export type TaskAgenda = {
  /** Antes de gravar: quem pede o evento precisa da Agenda conectada. */
  requireReady(): Promise<void>;
  /** `wanted` cria ou tira o evento; sem ele, o evento que existir acompanha a tarefa. */
  sync(task: Task, wanted: boolean | undefined): Promise<void>;
  remove(taskId: string): Promise<void>;
  /** As tarefas que têm evento. */
  taskIds(): Promise<ReadonlySet<string>>;
};

export class TaskAgendaService implements TaskAgenda {
  private readonly calendar: CalendarService;
  private readonly links: CalendarLinkRepository;
  private readonly clock: Clock;

  constructor(calendar: CalendarService, links: CalendarLinkRepository, clock: Clock) {
    this.calendar = calendar;
    this.links = links;
    this.clock = clock;
  }

  async requireReady(): Promise<void> {
    if ((await this.calendar.status()) !== "connected") this.refuse();
  }

  async sync(task: Task, wanted: boolean | undefined): Promise<void> {
    const link = await this.linkOf(task.id);
    if (wanted === false || task.dueDate === null) {
      if (link) await this.drop(link);
      return;
    }
    const { id, title, dueDate: date, dueTime: time } = task;
    if (link) {
      const outcome = await this.calendar.change({
        event: eventReference(link.mirrorCalendarId, link.eventId),
        title,
        date,
        time,
        isAllDay: time === null,
        durationInMinutes: null,
        ...NOTHING_ELSE,
      });
      // Apagado direto na agenda: o vínculo sai, e só um novo pedido cria outro.
      if (outcome === "event-not-found") await this.links.remove(link.eventId);
      if (outcome !== "event-not-found" || !wanted) return this.check(outcome, wanted);
    }
    if (!wanted) return;
    const outcome = await this.calendar.create(
      {
        // Um id novo a cada vez: o Google não devolve o de um evento apagado.
        id: `task:${id}:${this.clock.now().getTime()}`,
        calendarId: MAIN_CALENDAR,
        taskId: id,
        title,
        date,
        time,
        durationInMinutes: DURATION_IN_MINUTES,
        ...NOTHING_ELSE,
      },
      { isTaskEvent: true },
    );
    this.check(outcome, wanted);
  }

  async remove(taskId: string): Promise<void> {
    const link = await this.linkOf(taskId);
    if (link) await this.drop(link);
  }

  async taskIds(): Promise<ReadonlySet<string>> {
    return new Set((await this.links.listMirrored()).map((link) => link.taskId));
  }

  private async linkOf(taskId: string): Promise<MirroredEvent | null> {
    const mirrored = await this.links.listMirrored();
    return mirrored.find((link) => link.taskId === taskId) ?? null;
  }

  /** Sem a Agenda, o vínculo fica: o evento continua lá, e a tarefa segue o seu caminho. */
  private async drop(link: MirroredEvent): Promise<void> {
    const reference = eventReference(link.mirrorCalendarId, link.eventId);
    if ((await this.calendar.remove(reference)) === "done") await this.links.remove(link.eventId);
  }

  /** Só quem pediu o evento é avisado; editar o título de uma tarefa não falha por causa dele. */
  private check(outcome: string, wanted: boolean | undefined): void {
    if (wanted && outcome === "not-connected") this.refuse();
  }

  private refuse(): never {
    throw new ValidationError<TaskRefusal>("calendar-not-connected");
  }
}

/** A tarefa não diz descrição, local nem antecedência: o aviso é o padrão da agenda da pessoa. */
const NOTHING_ELSE = { description: null, location: null, reminderInMinutes: null };
