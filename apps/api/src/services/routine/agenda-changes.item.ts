import { editTaskRequestSchema } from "@prumo/shared/schemas/task.schema";
import { dayOf, timeOf } from "trama-engine";
import type { GoogleEvent } from "../../infra/google/google-calendar-api.ts";
import type {
  CalendarLinkRepository,
  MirroredEvent,
} from "../../repositories/calendar-link.repository.ts";
import type { CalendarService } from "../calendar.service.ts";
import type { RoutineFindings, RoutineItem } from "../routine.service.ts";
import type { TaskService } from "../task.service.ts";

/** O que se mudou direto na Google Agenda volta para a tarefa dona do evento. */
export class AgendaChangesItem implements RoutineItem {
  readonly name = "agenda";
  private readonly calendar: CalendarService;
  private readonly links: CalendarLinkRepository;
  private readonly taskService: TaskService;
  private readonly timeZone: string;

  constructor(
    calendar: CalendarService,
    links: CalendarLinkRepository,
    taskService: TaskService,
    timeZone: string,
  ) {
    this.calendar = calendar;
    this.links = links;
    this.taskService = taskService;
    this.timeZone = timeZone;
  }

  async run(since: Date | null): Promise<RoutineFindings> {
    const mirrored = new Map((await this.links.listMirrored()).map((link) => [link.eventId, link]));
    if (mirrored.size === 0) return {};
    const changedTaskIds: string[] = [];
    for (const event of await this.calendar.taskEventChanges(since)) {
      const link = mirrored.get(event.id);
      // O que o próprio Prumo escreveu não volta.
      if (!link || event.updated === link.writtenVersion) continue;
      // Um evento com problema não segura os outros.
      try {
        if (await this.bringBack(link, event)) changedTaskIds.push(link.taskId);
      } catch (error) {
        console.error(error);
      }
    }
    return { changedTaskIds };
  }

  private async bringBack(link: MirroredEvent, event: GoogleEvent): Promise<boolean> {
    // Apagado na agenda: a tarefa fica, só perde o evento.
    if (event.status === "cancelled") {
      await this.links.remove(link.eventId);
      return false;
    }
    const startsAt = event.start?.dateTime;
    const changes = editTaskRequestSchema.safeParse({
      ...(event.summary?.trim() ? { title: event.summary } : {}),
      dueDate: startsAt ? dayOf(new Date(startsAt), this.timeZone) : event.start?.date,
      dueTime: startsAt ? timeOf(new Date(startsAt), this.timeZone) : null,
    });
    if (!changes.success) return false;
    await this.taskService.edit(link.taskId, changes.data, "calendar");
    await this.links.save({ ...link, writtenVersion: event.updated ?? null });
    return true;
  }
}
