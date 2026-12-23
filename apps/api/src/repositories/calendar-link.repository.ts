import type { Database } from "../infra/database/database.ts";

export type CalendarLink = {
  eventId: string;
  taskId: string | null;
  writtenVersion: string | null;
};

export type CalendarLinkRepository = {
  findByEvent(eventId: string): Promise<CalendarLink | null>;
  findByTask(taskId: string): Promise<CalendarLink | null>;
  save(link: CalendarLink): Promise<void>;
};

type Row = { event_id: string; task_id: string | null; written_version: string | null };

const fromRow = (row: Row | undefined): CalendarLink | null =>
  row === undefined
    ? null
    : { eventId: row.event_id, taskId: row.task_id, writtenVersion: row.written_version };

export class PostgresCalendarLinkRepository implements CalendarLinkRepository {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  async findByEvent(eventId: string): Promise<CalendarLink | null> {
    const [row] = await this.database<Row[]>`
      SELECT event_id, task_id, written_version FROM calendar_links WHERE event_id = ${eventId}
    `;
    return fromRow(row);
  }

  async findByTask(taskId: string): Promise<CalendarLink | null> {
    const [row] = await this.database<Row[]>`
      SELECT event_id, task_id, written_version
        FROM calendar_links
       WHERE task_id = ${taskId}
       LIMIT 1
    `;
    return fromRow(row);
  }

  async save({ eventId, taskId, writtenVersion }: CalendarLink): Promise<void> {
    await this.database`
      INSERT INTO calendar_links (event_id, task_id, written_version)
      VALUES (${eventId}, ${taskId}, ${writtenVersion})
      ON CONFLICT (event_id)
      DO UPDATE SET task_id = EXCLUDED.task_id, written_version = EXCLUDED.written_version
    `;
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

  async save(link: CalendarLink): Promise<void> {
    this.linksByEventId.set(link.eventId, link);
  }
}
