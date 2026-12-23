import { createHash } from "node:crypto";
import {
  type CalendarActions,
  type CalendarMove,
  type CalendarOutcome,
  type CalendarSignalEvent,
  dayOf,
  type FlowSignal,
  type NewCalendarEvent,
  timeOf,
} from "trama-engine";
import { addDays, addMinutes } from "../helpers/calendar-times.ts";
import type { Clock } from "../infra/clock.ts";
import type { GoogleEvent, GoogleEventChanges } from "../infra/google/google-calendar-api.ts";
import type { CalendarLinkRepository } from "../repositories/calendar-link.repository.ts";
import type { GoogleConnectionRepository } from "../repositories/google-connection.repository.ts";
import type { CalendarConnectionService } from "./calendar-connection.service.ts";

/** A maior antecedência que o bloco "vai começar" oferece. */
const UPCOMING_WINDOW_IN_MS = 60 * 60_000;
/** Folga para o relógio do Google não estar igual ao daqui. */
const CLOCK_SKEW_IN_MS = 5000;
const MINUTE_IN_MS = 60_000;

/** O que mudou na agenda; `commit` guarda até onde se leu, depois que o motor guardou tudo. */
export type CalendarReading = { signals: FlowSignal[]; commit(): Promise<void> };

const NOTHING: CalendarReading = { signals: [], commit: async () => {} };

type CalendarDependencies = {
  connectionService: CalendarConnectionService;
  connectionRepository: GoogleConnectionRepository;
  linkRepository: CalendarLinkRepository;
  clock: Clock;
};

/**
 * A ponte entre a Agenda do Google e a Trama Engine: conta ao motor o que mudou e marca e remarca o
 * que um fluxo pede.
 */
export class CalendarService implements CalendarActions {
  private readonly dependencies: CalendarDependencies;

  constructor(dependencies: CalendarDependencies) {
    this.dependencies = dependencies;
  }

  async read(): Promise<CalendarReading> {
    const { connectionService, connectionRepository, clock } = this.dependencies;
    const now = clock.now();
    const used = await connectionService.use(async (google, refreshToken) => {
      const { syncToken, syncedAt } = await connectionRepository.find();
      // Na primeira leitura, ou com o token vencido, só marca o ponto de partida.
      let page = syncToken === null ? null : await google.listChanges(refreshToken, { syncToken });
      const changed = page === null ? [] : page.events;
      page ??= await google.listChanges(refreshToken, { from: now });
      const signals: FlowSignal[] = [];
      for (const item of changed) {
        const event =
          item.status === "cancelled" ? ((await google.find(refreshToken, item.id)) ?? item) : item;
        // Um cancelado buscado de novo traz o título e o dia que a lista de mudanças não traz.
        const signal = await this.changeSignal(event, item.status, syncedAt ?? now);
        if (signal !== null) signals.push(signal);
      }
      const until = new Date(now.getTime() + UPCOMING_WINDOW_IN_MS);
      for (const event of await google.listBetween(refreshToken, now, until)) {
        const signal = await this.upcomingSignal(event, now);
        if (signal !== null) signals.push(signal);
      }
      return { signals, syncToken: page?.syncToken ?? null };
    });
    if (used === null) return NOTHING;
    const { signals, syncToken } = used.result;
    return {
      signals,
      commit: async () => {
        const connection = await connectionRepository.find();
        await connectionRepository.save({ ...connection, syncToken, syncedAt: now });
      },
    };
  }

  async create({ id, title, date, time, durationInMinutes, taskId }: NewCalendarEvent) {
    const eventId = createHash("sha256").update(id).digest("hex").slice(0, 40);
    const { timeZone } = this.dependencies.clock;
    const times =
      time === null
        ? { start: { date }, end: { date: addDays(date, 1) } }
        : {
            start: { dateTime: addMinutes(date, time, 0), timeZone },
            end: { dateTime: addMinutes(date, time, durationInMinutes), timeZone },
          };
    const used = await this.dependencies.connectionService.use(async (google, refreshToken) => {
      // A marca `prumo` impede que o evento criado aqui volte como novidade da agenda.
      const event = {
        id: eventId,
        summary: title,
        ...times,
        extendedProperties: { private: { prumo: "1" } },
      };
      const created = await google.insert(refreshToken, event);
      await this.dependencies.linkRepository.save({
        eventId,
        taskId,
        writtenVersion: created?.updated ?? null,
      });
    });
    return used === null ? "not-connected" : "done";
  }

  async move({ eventId, taskId, date, time }: CalendarMove): Promise<CalendarOutcome> {
    const { connectionService, linkRepository } = this.dependencies;
    const linked = taskId === null ? null : await linkRepository.findByTask(taskId);
    const targetId = eventId ?? linked?.eventId ?? null;
    if (targetId === null) return "event-not-found";
    const used = await connectionService.use(async (google, refreshToken) => {
      const event = await google.find(refreshToken, targetId);
      if (event === null || event.status === "cancelled") return false;
      const written = await google.patch(refreshToken, targetId, this.movedTo(event, date, time));
      if (written === null) return false;
      const link = await linkRepository.findByEvent(targetId);
      await linkRepository.save({
        eventId: targetId,
        taskId: link?.taskId ?? taskId,
        writtenVersion: written.updated ?? null,
      });
      return true;
    });
    if (used === null) return "not-connected";
    return used.result ? "done" : "event-not-found";
  }

  /** Para o outro dia, com a mesma duração; sem `time`, no mesmo horário. */
  private movedTo(event: GoogleEvent, date: string, time: string | null): GoogleEventChanges {
    const { timeZone } = this.dependencies.clock;
    const startsAt = event.start?.dateTime;
    const endsAt = event.end?.dateTime;
    if (startsAt === undefined || endsAt === undefined) {
      const first = event.start?.date ?? date;
      const days = Math.round(
        (Date.parse(event.end?.date ?? addDays(first, 1)) - Date.parse(first)) / 86_400_000,
      );
      return { start: { date }, end: { date: addDays(date, days) } };
    }
    const startTime = time ?? timeOf(new Date(startsAt), timeZone);
    const minutes = (Date.parse(endsAt) - Date.parse(startsAt)) / MINUTE_IN_MS;
    return {
      start: { dateTime: addMinutes(date, startTime, 0), timeZone },
      end: { dateTime: addMinutes(date, startTime, minutes), timeZone },
    };
  }

  private async changeSignal(
    event: GoogleEvent,
    status: string | undefined,
    since: Date,
  ): Promise<FlowSignal | null> {
    const link = await this.dependencies.linkRepository.findByEvent(event.id);
    // O que o próprio Prumo escreveu não é novidade.
    if (link !== null && event.updated !== undefined && link.writtenVersion === event.updated) {
      return null;
    }
    const isCancelled = status === "cancelled";
    const createdAt = Date.parse(event.created ?? "");
    const isNew = !isCancelled && createdAt >= since.getTime() - CLOCK_SKEW_IN_MS;
    if (isNew && event.extendedProperties?.private?.prumo === "1") return null;
    const change = isCancelled ? "cancelled" : isNew ? "created" : "changed";
    const changedAt = event.updated === undefined ? since : new Date(event.updated);
    return {
      kind: "calendar",
      change,
      key: isNew ? `${event.id}:created` : `${event.id}:${changedAt.toISOString()}`,
      changedAt,
      event: await this.signalEventOf(event, link?.taskId ?? null, isCancelled),
    };
  }

  private async upcomingSignal(event: GoogleEvent, now: Date): Promise<FlowSignal | null> {
    const startsAt = event.start?.dateTime;
    if (startsAt === undefined || event.status === "cancelled") return null;
    const { linkRepository } = this.dependencies;
    const link =
      (await linkRepository.findByEvent(event.id)) ??
      (event.recurringEventId === undefined
        ? null
        : await linkRepository.findByEvent(event.recurringEventId));
    return {
      kind: "calendar-upcoming",
      now,
      startsAt: new Date(startsAt),
      key: `${event.id}:${new Date(startsAt).toISOString()}`,
      event: await this.signalEventOf(event, link?.taskId ?? null),
    };
  }

  /** Os nomes que a pessoa vê no script, iguais aos das tarefas quando dizem a mesma coisa. */
  private async signalEventOf(
    event: GoogleEvent,
    taskId: string | null,
    isCancelled = false,
  ): Promise<CalendarSignalEvent> {
    const { timeZone } = this.dependencies.clock;
    const startsAt = event.start?.dateTime === undefined ? null : new Date(event.start.dateTime);
    return {
      taskId,
      data: {
        titulo: event.summary ?? "Sem título",
        prazo: startsAt === null ? (event.start?.date ?? null) : dayOf(startsAt, timeZone),
        hora: startsAt === null ? null : timeOf(startsAt, timeZone),
        local: event.location ?? null,
        situacao: isCancelled ? "cancelado" : "marcado",
        evento: event.id,
      },
    };
  }
}
