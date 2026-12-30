import type { Database } from "../infra/database/database.ts";

export type CalendarLink = {
  eventId: string;
  taskId: string | null;
  writtenVersion: string | null;
  /** A agenda do evento que a própria tarefa criou; `null` nos outros vínculos. */
  mirrorCalendarId?: string | null;
};

export type MirroredEvent = CalendarLink & { taskId: string; mirrorCalendarId: string };

export type CalendarLinkRepository = {
  findByEvent(eventId: string): Promise<CalendarLink | null>;
  findByTask(taskId: string): Promise<CalendarLink | null>;
  /** Os eventos que as tarefas criaram. */
  listMirrored(): Promise<MirroredEvent[]>;
  /** Sem `mirrorCalendarId`, o que já havia fica. */
  save(link: CalendarLink): Promise<void>;
  remove(eventId: string): Promise<void>;
};

type Row = {
  event_id: string;
  task_id: string | null;
  written_version: string | null;
  mirror_calendar_id: string | null;
};

const fromRow = (row: Row | undefined): CalendarLink | null =>
  row === undefined
    ? null
    : {
        eventId: row.event_id,
        taskId: row.task_id,
        writtenVersion: row.written_version,
        mirrorCalendarId: row.mirror_calendar_id,
      };

export class PostgresCalendarLinkRepository implements CalendarLinkRepository {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  async findByEvent(eventId: string): Promise<CalendarLink | null> {
    const [row] = await this.database<Row[]>`
      SELECT * FROM calendar_links WHERE event_id = ${eventId}
    `;
    return fromRow(row);
  }

  async findByTask(taskId: string): Promise<CalendarLink | null> {
    const [row] = await this.database<Row[]>`
      SELECT *
        FROM calendar_links
       WHERE task_id = ${taskId}
       LIMIT 1
    `;
    return fromRow(row);
  }

  async listMirrored(): Promise<MirroredEvent[]> {
    const rows = await this.database<Row[]>`
      SELECT * FROM calendar_links WHERE mirror_calendar_id IS NOT NULL
    `;
    return rows.map((row) => fromRow(row) as MirroredEvent);
  }

  async save(link: CalendarLink): Promise<void> {
    const { eventId, taskId, writtenVersion, mirrorCalendarId = null } = link;
    await this.database`
      INSERT INTO calendar_links (event_id, task_id, written_version, mirror_calendar_id)
      VALUES (${eventId}, ${taskId}, ${writtenVersion}, ${mirrorCalendarId})
      ON CONFLICT (event_id)
      DO UPDATE SET
        task_id = EXCLUDED.task_id,
        written_version = EXCLUDED.written_version,
        mirror_calendar_id = COALESCE(EXCLUDED.mirror_calendar_id, calendar_links.mirror_calendar_id)
    `;
  }

  async remove(eventId: string): Promise<void> {
    await this.database`DELETE FROM calendar_links WHERE event_id = ${eventId}`;
  }
}

export class InMemoryCalendarLinkRepository implements CalendarLinkRepository {
  private readonly linksByEventId = new Map<string, CalendarLink>();

  async findByEvent(eventId: string): Promise<CalendarLink | null> {
    return this.linksByEventId.get(eventId) ?? null;
  }

  async findByTask(taskId: string): Promise<CalendarLink | null> {
    return [...this.linksByEventId.values()].find((link) => link.taskId === taskId) ?? null;
  }

  async listMirrored(): Promise<MirroredEvent[]> {
    return [...this.linksByEventId.values()].filter(
      (link): link is MirroredEvent => Boolean(link.mirrorCalendarId) && link.taskId !== null,
    );
  }

  async save(link: CalendarLink): Promise<void> {
    const before = this.linksByEventId.get(link.eventId)?.mirrorCalendarId ?? null;
    const mirrorCalendarId = link.mirrorCalendarId ?? before;
    this.linksByEventId.set(link.eventId, { ...link, mirrorCalendarId });
  }

  async remove(eventId: string): Promise<void> {
    this.linksByEventId.delete(eventId);
  }
}
