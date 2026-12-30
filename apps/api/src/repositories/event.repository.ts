import type { DomainEvent, EventStore, NewEvent } from "@prumo/event-log";
import type { Database, JsonValue, Transaction } from "../infra/database/database.ts";
import type { EventMapper } from "../mappers/event.mapper.ts";
import type { EventModel } from "../models/event.model.ts";

export class PostgresEventRepository implements EventStore {
  private readonly database: Database;
  private readonly mapper: EventMapper;

  constructor(database: Database, mapper: EventMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  /**
   * Com a `transaction` de uma mudança, o evento é guardado junto com ela. Os eventos de uma mesma
   * transação ficam com o mesmo instante.
   */
  async append(events: readonly NewEvent[], transaction?: Transaction): Promise<void> {
    if (transaction === undefined) {
      await this.database.begin((own) => this.append(events, own));
      return;
    }
    for (const { type, subject, actor, data } of events) {
      await transaction`
        INSERT INTO events (type, subject_kind, subject_id, actor, data)
        VALUES (${type}, ${subject.kind}, ${subject.id}, ${actor},
                ${transaction.json(data as JsonValue)})
      `;
    }
  }

  async listBySubject(subjectId: string): Promise<DomainEvent[]> {
    const rows = await this.database<EventModel[]>`
      SELECT sequence, id, type, subject_kind, subject_id, actor, at, data
        FROM events
       WHERE subject_id = ${subjectId}
       ORDER BY at DESC, sequence DESC
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async listRecent(limit: number): Promise<DomainEvent[]> {
    const rows = await this.database<EventModel[]>`
      SELECT sequence, id, type, subject_kind, subject_id, actor, at, data
        FROM events
       ORDER BY at DESC, sequence DESC
       LIMIT ${limit}
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async listUnreadByFlows(): Promise<DomainEvent[]> {
    const rows = await this.database<EventModel[]>`
      SELECT sequence, id, type, subject_kind, subject_id, actor, at, data
        FROM events
       WHERE NOT is_read_by_flows
       ORDER BY sequence
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async markReadByFlows(sequence: number): Promise<void> {
    await this.database`UPDATE events SET is_read_by_flows = true WHERE sequence = ${sequence}`;
  }
}

export class InMemoryEventRepository implements EventStore {
  private readonly events: DomainEvent[] = [];
  private readonly readSequences = new Set<number>();
  private lastInstant = 0;

  async append(events: readonly NewEvent[]): Promise<void> {
    // Como no banco, cada gravação tem o seu instante, mesmo duas no mesmo milissegundo.
    this.lastInstant = Math.max(Date.now(), this.lastInstant + 1);
    const at = new Date(this.lastInstant).toISOString();
    for (const event of events) {
      const sequence = this.events.length + 1;
      this.events.push({ ...event, id: crypto.randomUUID(), sequence, at });
    }
  }

  async listBySubject(subjectId: string): Promise<DomainEvent[]> {
    return this.events.filter(({ subject }) => subject.id === subjectId).reverse();
  }

  async listRecent(limit: number): Promise<DomainEvent[]> {
    return this.events.toReversed().slice(0, limit);
  }

  async listUnreadByFlows(): Promise<DomainEvent[]> {
    return this.events.filter(({ sequence }) => !this.readSequences.has(sequence));
  }

  async markReadByFlows(sequence: number): Promise<void> {
    this.readSequences.add(sequence);
  }
}
