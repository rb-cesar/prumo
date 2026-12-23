import type { Database, JsonValue } from "../infra/database/database.ts";
import type { ChatRequestMapper } from "../mappers/chat-request.mapper.ts";
import type { ChatRequestModel } from "../models/chat-request.model.ts";
import type { ChatRequest, ChatReview } from "../schemas/chat-request.schema.ts";

export type ChatSession = { id: string; title: string; updatedAt: string };

export type ChatRequestRepository = {
  /** Da conversa usada por último para a mais antiga; o título é a primeira frase. */
  listSessions(): Promise<ChatSession[]>;
  /** Na ordem em que foram feitos. */
  listOfSession(sessionId: string): Promise<ChatRequest[]>;
  /** Cria a conversa se ela ainda não existe. */
  save(request: ChatRequest): Promise<void>;
  saveReview(requestId: string, review: ChatReview): Promise<void>;
  /** Os pedidos de criar, do mais antigo para o mais novo: é deles que sai o treino. */
  listCreations(): Promise<ChatRequest[]>;
};

export class PostgresChatRequestRepository implements ChatRequestRepository {
  private readonly database: Database;
  private readonly mapper: ChatRequestMapper;

  constructor(database: Database, mapper: ChatRequestMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async listSessions(): Promise<ChatSession[]> {
    const rows = await this.database<Array<{ id: string; title: string; updated_at: Date }>>`
      SELECT s.id, s.updated_at,
             (SELECT phrase FROM chat_requests r
               WHERE r.session_id = s.id AND r.deleted_at IS NULL
               ORDER BY r.created_at, r.id LIMIT 1) AS title
        FROM chat_sessions s
       WHERE s.deleted_at IS NULL
       ORDER BY s.updated_at DESC, s.id
    `;
    return rows.map(({ id, title, updated_at }) => ({
      id,
      title,
      updatedAt: new Date(updated_at).toISOString(),
    }));
  }

  async listOfSession(sessionId: string): Promise<ChatRequest[]> {
    const rows = await this.database<ChatRequestModel[]>`
      SELECT id, session_id, phrase, mode, sent_on, engine, envelope_names, reply, failure, outcome,
             reviewed_cards, reviewed_tasks
        FROM chat_requests
       WHERE session_id = ${sessionId} AND deleted_at IS NULL
       ORDER BY created_at, id
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async listCreations(): Promise<ChatRequest[]> {
    const rows = await this.database<ChatRequestModel[]>`
      SELECT id, session_id, phrase, mode, sent_on, engine, envelope_names, reply, failure, outcome,
             reviewed_cards, reviewed_tasks
        FROM chat_requests
       WHERE mode = 'create' AND deleted_at IS NULL
       ORDER BY created_at, id
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async save(request: ChatRequest): Promise<void> {
    const row = this.mapper.toDatabase(request);
    await this.database`
      INSERT INTO chat_sessions (id) VALUES (${row.session_id})
      ON CONFLICT (id) DO UPDATE SET updated_at = now()
    `;
    await this.database`
      INSERT INTO chat_requests (id, session_id, phrase, mode, sent_on, engine, envelope_names, reply,
                                 failure)
      VALUES (${row.id}, ${row.session_id}, ${row.phrase}, ${row.mode}, ${row.sent_on}, ${row.engine},
              ${this.json(row.envelope_names)}, ${this.json(row.reply)}, ${row.failure})
      ON CONFLICT (id) DO UPDATE SET
        engine = excluded.engine,
        reply = excluded.reply,
        failure = excluded.failure,
        updated_at = now()
    `;
  }

  async saveReview(requestId: string, review: ChatReview): Promise<void> {
    await this.database`
      UPDATE chat_requests
         SET outcome = ${review.outcome}, reviewed_cards = ${this.json(review.cards)},
             reviewed_tasks = ${this.json(review.tasks)}, updated_at = now()
       WHERE id = ${requestId}
    `;
  }

  private json(value: unknown) {
    return value === null ? null : this.database.json(value as JsonValue);
  }
}

export class InMemoryChatRequestRepository implements ChatRequestRepository {
  private readonly requestsById = new Map<string, ChatRequest>();
  /** A última é a usada por último. */
  private sessionIds: string[] = [];
  private readonly usedAt = new Map<string, string>();

  async listSessions(): Promise<ChatSession[]> {
    return [...this.sessionIds].reverse().map((id) => ({
      id,
      title: this.ofSession(id)[0]?.phrase ?? "",
      updatedAt: this.usedAt.get(id) ?? "",
    }));
  }

  async listOfSession(sessionId: string): Promise<ChatRequest[]> {
    return this.ofSession(sessionId);
  }

  async save(request: ChatRequest): Promise<void> {
    this.sessionIds = [
      ...this.sessionIds.filter((id) => id !== request.sessionId),
      request.sessionId,
    ];
    this.usedAt.set(request.sessionId, new Date().toISOString());
    const review = this.requestsById.get(request.id)?.review ?? request.review;
    this.requestsById.set(request.id, { ...request, review });
  }

  async saveReview(requestId: string, review: ChatReview): Promise<void> {
    const request = this.requestsById.get(requestId);
    if (request !== undefined) this.requestsById.set(requestId, { ...request, review });
  }

  async listCreations(): Promise<ChatRequest[]> {
    return [...this.requestsById.values()].filter((request) => request.mode === "create");
  }

  private ofSession(sessionId: string): ChatRequest[] {
    return [...this.requestsById.values()].filter((request) => request.sessionId === sessionId);
  }
}
