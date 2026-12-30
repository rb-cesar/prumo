/*
 * Os dias que já passaram, no SQLite do próprio Durable Object. Só a conversa atual fica no chat: abrir o
 * app não carrega o histórico, e o modelo não o relê. Uma linha por mensagem, para nenhuma ficar grande.
 */

import type { UIMessage } from "ai";
import { previewOf } from "./day-rule.ts";

export type Sql = <Row>(strings: TemplateStringsArray, ...values: (string | number)[]) => Row[];

export type PastDay = { day: string; preview: string };

export class DayStore {
  private readonly sql: Sql;

  constructor(sql: Sql) {
    this.sql = sql;
    this.sql`CREATE TABLE IF NOT EXISTS yuna_days (day TEXT PRIMARY KEY, preview TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS yuna_day_messages (
      id TEXT PRIMARY KEY, day TEXT NOT NULL, position INTEGER NOT NULL, message TEXT NOT NULL
    )`;
  }

  save(day: string, messages: readonly UIMessage[]): void {
    const [held] = this.sql<{ total: number }>`
      SELECT COUNT(*) AS total FROM yuna_day_messages WHERE day = ${day}`;
    const first = held?.total ?? 0;
    for (const [index, message] of messages.entries()) {
      this.sql`INSERT OR REPLACE INTO yuna_day_messages (id, day, position, message)
        VALUES (${message.id}, ${day}, ${first + index}, ${JSON.stringify(message)})`;
    }
    this
      .sql`INSERT OR IGNORE INTO yuna_days (day, preview) VALUES (${day}, ${previewOf(messages)})`;
  }

  /** Do mais novo para o mais antigo. */
  list(): PastDay[] {
    return this.sql<PastDay>`SELECT day, preview FROM yuna_days ORDER BY day DESC`;
  }

  messagesOf(day: string): UIMessage[] {
    return this.sql<{ message: string }>`
      SELECT message FROM yuna_day_messages WHERE day = ${day} ORDER BY position`.map(
      (row) => JSON.parse(row.message) as UIMessage,
    );
  }

  /** Se a mensagem já é de um dia guardado. */
  has(id: string): boolean {
    return this.sql`SELECT 1 FROM yuna_day_messages WHERE id = ${id}`.length > 0;
  }
}
