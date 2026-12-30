import { createHash } from "node:crypto";
import {
  CALENDAR_SERVICE,
  type CalendarActions,
  type CalendarChange,
  type CalendarEventType,
  type CalendarOutcome,
  calendarEventFactory,
  type ExternalAdapter,
  type ExternalReading,
  type ExternalSignal,
  type ListedCalendarEvent,
  type NewCalendarEvent,
} from "trama-engine";
import { changedEventTimes, eventTimes } from "../helpers/calendar-event-times.ts";
import { parseEventReference } from "../helpers/calendar-reference.ts";
import type { Clock } from "../infra/clock.ts";
import {
  GoogleAccessRevokedError,
  type GoogleCalendarApi,
  type GoogleEvent,
  type GoogleEventChanges,
} from "../infra/google/google-calendar-api.ts";
import { calendarItemOf } from "../mappers/calendar-event.mapper.ts";
import type { CalendarLinkRepository } from "../repositories/calendar-link.repository.ts";
import type { GoogleConnectionRepository } from "../repositories/google-connection.repository.ts";
import type { CalendarConnectionService } from "./calendar-connection.service.ts";

/** A maior antecedência que o Trigger "estiver para começar" oferece. */
const UPCOMING_WINDOW_IN_MS = 60 * 60_000;
const DAY_IN_MS = 24 * 60 * 60_000;
/** Mais antigo que isso o Google recusa, e já não interessa. */
const LONGEST_LOOK_BACK_IN_MS = 7 * DAY_IN_MS;
/** Folga para o relógio do Google não estar igual ao daqui. */
const CLOCK_SKEW_IN_MS = 5000;

const NOTHING: ExternalReading = { signals: [], commit: async () => {} };

/** Até onde se leu cada agenda: o token do Google e quando. */
type Cursors = Record<string, { syncToken: string; syncedAt: string }>;

const cursorsOf = (stored: string | null): Cursors => (stored === null ? {} : JSON.parse(stored));

type CalendarDependencies = {
  connectionService: CalendarConnectionService;
  connectionRepository: GoogleConnectionRepository;
  linkRepository: CalendarLinkRepository;
  clock: Clock;
};

type Access = { google: GoogleCalendarApi; refreshToken: string };

/**
 * A Google Agenda como um serviço de fora da Trama Engine: conta o que mudou nas agendas que algum fluxo
 * escuta e cria e muda eventos.
 */
export class CalendarService implements ExternalAdapter, CalendarActions {
  readonly service = CALENDAR_SERVICE;
  private readonly dependencies: CalendarDependencies;

  constructor(dependencies: CalendarDependencies) {
    this.dependencies = dependencies;
  }

  status() {
    return this.dependencies.connectionService.status();
  }

  async listen(calendarIds: readonly string[]): Promise<ExternalReading> {
    const { connectionService, connectionRepository, clock } = this.dependencies;
    const now = clock.now();
    const used = await connectionService.use(async (google, refreshToken) => {
      const stored = cursorsOf((await connectionRepository.find()).syncToken);
      // Agenda que deixou de ser escutada sai daqui: se voltar, começa do zero.
      const cursors: Cursors = {};
      const signals: ExternalSignal[] = [];
      for (const calendarId of calendarIds) {
        const before = stored[calendarId];
        try {
          const read = await this.readCalendar({ google, refreshToken }, calendarId, before, now);
          signals.push(...read.signals);
          if (read.syncToken !== null) {
            cursors[calendarId] = { syncToken: read.syncToken, syncedAt: now.toISOString() };
          }
        } catch (error) {
          // Acesso recusado vale para a conta toda: quem trata é a conexão.
          if (error instanceof GoogleAccessRevokedError) throw error;
          // Uma agenda com problema não para as outras; a próxima olhada lê de onde parou.
          console.error(error);
          if (before !== undefined) cursors[calendarId] = before;
        }
      }
      return { signals, cursors };
    });
    if (used === null) return NOTHING;
    const { signals, cursors } = used.result;
    return {
      signals,
      commit: async () => {
        const connection = await connectionRepository.find();
        await connectionRepository.save({
          ...connection,
          syncToken: JSON.stringify(cursors),
          syncedAt: now,
        });
      },
    };
  }

  async forget(): Promise<void> {
    const { connectionRepository } = this.dependencies;
    const connection = await connectionRepository.find();
    if (connection.syncToken === null) return;
    await connectionRepository.save({ ...connection, syncToken: null, syncedAt: null });
  }

  async list(calendarId: string, days: number): Promise<ListedCalendarEvent[] | "not-connected"> {
    const { connectionService, clock } = this.dependencies;
    const now = clock.now();
    const until = new Date(now.getTime() + days * DAY_IN_MS);
    const used = await connectionService.use((google, refreshToken) =>
      google.listBetween(refreshToken, calendarId, now, until),
    );
    if (used === null) return "not-connected";
    return used.result.map((event) => this.listed(calendarId, event));
  }

  async find(reference: string) {
    const target = parseEventReference(reference);
    if (target === null) return "event-not-found" as const;
    const { calendarId, eventId } = target;
    const used = await this.dependencies.connectionService.use((google, refreshToken) =>
      google.find(refreshToken, calendarId, eventId),
    );
    if (used === null) return "not-connected" as const;
    const event = used.result;
    if (event === null || event.status === "cancelled") return "event-not-found" as const;
    return this.listed(calendarId, event);
  }

  async remove(reference: string): Promise<CalendarOutcome> {
    const target = parseEventReference(reference);
    if (target === null) return "event-not-found";
    const { calendarId, eventId } = target;
    const used = await this.dependencies.connectionService.use((google, refreshToken) =>
      google.remove(refreshToken, calendarId, eventId),
    );
    return used === null ? "not-connected" : "done";
  }

  private listed(calendarId: string, event: GoogleEvent): ListedCalendarEvent {
    const item = calendarItemOf(event, {
      calendarId,
      timeZone: this.dependencies.clock.timeZone,
      taskId: null,
      isCancelled: false,
      fallbackChangedAt: this.dependencies.clock.now(),
    });
    return {
      evento: item.reference,
      titulo: item.title,
      dia: item.date ?? "",
      inicio: item.startTime,
      fim: item.endTime,
      local: item.location ?? "",
      descricao: item.description ?? "",
    };
  }

  /** O que mudou desde um momento na agenda onde os eventos das tarefas moram. Um pedido só. */
  async taskEventChanges(since: Date | null): Promise<GoogleEvent[]> {
    const { connectionService, clock } = this.dependencies;
    const now = clock.now().getTime();
    const from = Math.max(since?.getTime() ?? now - DAY_IN_MS, now - LONGEST_LOOK_BACK_IN_MS);
    const used = await connectionService.use((google, refreshToken) =>
      google.listChanges(refreshToken, "primary", { updatedSince: new Date(from) }),
    );
    return used?.result?.events ?? [];
  }

  /** `isTaskEvent`: o evento acompanha a tarefa, e muda e sai junto com ela. */
  async create(event: NewCalendarEvent, { isTaskEvent = false } = {}): Promise<CalendarOutcome> {
    const { id, calendarId, taskId, date, time, durationInMinutes } = event;
    const eventId = createHash("sha256").update(id).digest("hex").slice(0, 40);
    const used = await this.dependencies.connectionService.use(async (google, refreshToken) => {
      // A marca `prumo` impede que o evento criado aqui volte como novidade da agenda.
      const created = await google.insert(refreshToken, calendarId, {
        id: eventId,
        summary: event.title,
        ...eventTimes(date, time, durationInMinutes, this.dependencies.clock.timeZone),
        ...this.extrasOf(event),
        extendedProperties: { private: { prumo: "1" } },
      });
      await this.dependencies.linkRepository.save({
        eventId,
        taskId,
        writtenVersion: created?.updated ?? null,
        mirrorCalendarId: isTaskEvent ? calendarId : null,
      });
    });
    return used === null ? "not-connected" : "done";
  }

  async change(change: CalendarChange): Promise<CalendarOutcome> {
    const target = parseEventReference(change.event);
    if (target === null) return "event-not-found";
    const { connectionService, linkRepository, clock } = this.dependencies;
    const { calendarId, eventId } = target;
    const used = await connectionService.use(async (google, refreshToken) => {
      const event = await google.find(refreshToken, calendarId, eventId);
      if (event === null || event.status === "cancelled") return false;
      const written = await google.patch(refreshToken, calendarId, eventId, {
        ...(change.title === null ? {} : { summary: change.title }),
        ...changedEventTimes(event, change, clock.timeZone),
        ...this.extrasOf(change),
      });
      if (written === null) return false;
      const link = await linkRepository.findByEvent(eventId);
      await linkRepository.save({
        eventId,
        taskId: link?.taskId ?? null,
        writtenVersion: written.updated ?? null,
      });
      return true;
    });
    if (used === null) return "not-connected";
    return used.result ? "done" : "event-not-found";
  }

  /** Descrição, local e lembrete: só o que foi preenchido. */
  private extrasOf({
    description,
    location,
    reminderInMinutes,
  }: Pick<CalendarChange, "description" | "location" | "reminderInMinutes">): GoogleEventChanges {
    const overrides = [{ method: "popup" as const, minutes: reminderInMinutes ?? 0 }];
    return {
      ...(description === null ? {} : { description }),
      ...(location === null ? {} : { location }),
      ...(reminderInMinutes === null ? {} : { reminders: { useDefault: false, overrides } }),
    };
  }

  private async readCalendar(
    { google, refreshToken }: Access,
    calendarId: string,
    cursor: Cursors[string] | undefined,
    now: Date,
  ) {
    // Na primeira leitura, ou com o token vencido, só marca o ponto de partida.
    let page =
      cursor === undefined
        ? null
        : await google.listChanges(refreshToken, calendarId, { syncToken: cursor.syncToken });
    const changed = page === null ? [] : page.events;
    page ??= await google.listChanges(refreshToken, calendarId, { from: now });
    const since = cursor === undefined ? now : new Date(cursor.syncedAt);
    const signals: ExternalSignal[] = [];
    for (const item of changed) {
      // Um cancelado buscado de novo traz o título e o dia que a lista de mudanças não traz.
      const event =
        item.status === "cancelled"
          ? ((await google.find(refreshToken, calendarId, item.id)) ?? item)
          : item;
      const signal = await this.changeSignal(calendarId, event, item.status, since);
      if (signal !== null) signals.push(signal);
    }
    const until = new Date(now.getTime() + UPCOMING_WINDOW_IN_MS);
    for (const event of await google.listBetween(refreshToken, calendarId, now, until)) {
      const signal = await this.signalFor("event-starting", calendarId, event);
      if (signal !== null) signals.push(signal);
    }
    return { signals, syncToken: page?.syncToken ?? null };
  }

  private async changeSignal(
    calendarId: string,
    event: GoogleEvent,
    status: string | undefined,
    since: Date,
  ): Promise<ExternalSignal | null> {
    const link = await this.dependencies.linkRepository.findByEvent(event.id);
    // O que o próprio Prumo escreveu não é novidade.
    if (link !== null && event.updated !== undefined && link.writtenVersion === event.updated) {
      return null;
    }
    const isCancelled = status === "cancelled";
    const createdAt = Date.parse(event.created ?? "");
    const isNew = !isCancelled && createdAt >= since.getTime() - CLOCK_SKEW_IN_MS;
    if (isNew && event.extendedProperties?.private?.prumo === "1") return null;
    const type = isNew ? "event-created" : "event-changed";
    return this.signalFor(type, calendarId, event, { isCancelled, since });
  }

  private async signalFor(
    type: CalendarEventType,
    calendarId: string,
    event: GoogleEvent,
    { isCancelled = event.status === "cancelled", since = this.dependencies.clock.now() } = {},
  ): Promise<ExternalSignal | null> {
    const { linkRepository, clock } = this.dependencies;
    const link =
      (await linkRepository.findByEvent(event.id)) ??
      (event.recurringEventId === undefined
        ? null
        : await linkRepository.findByEvent(event.recurringEventId));
    const item = calendarItemOf(event, {
      calendarId,
      timeZone: clock.timeZone,
      taskId: link?.taskId ?? null,
      isCancelled,
      fallbackChangedAt: since,
    });
    return calendarEventFactory.create(type, item, clock.now());
  }
}
