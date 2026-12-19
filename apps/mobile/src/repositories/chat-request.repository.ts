import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import {
  type ChatRequest,
  type ChatReview,
  chatRequestRowSchema,
} from "../schemas/chat-request.schema";

/** A ponte entre o app e o histórico do chat. As telas só gravam: ainda não há tela que o mostre. */
export type ChatRequestRepository = {
  list(): Promise<ChatRequest[]>;
  save(request: ChatRequest): Promise<void>;
  saveReview(requestId: string, review: ChatReview): Promise<void>;
};

export class SqliteChatRequestRepository implements ChatRequestRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  async list(): Promise<ChatRequest[]> {
    const rows = await this.database.queryAll<unknown>(
      `SELECT id, phrase, sent_on, engine, envelope_names, reply, failure, outcome, reviewed_cards
         FROM chat_requests WHERE deleted_at IS NULL ORDER BY rowid`,
    );
    return rows.map((row) => chatRequestRowSchema.parse(row));
  }

  async save(request: ChatRequest): Promise<void> {
    await this.database.run(
      `INSERT INTO chat_requests (id, phrase, sent_on, engine, envelope_names, reply, failure,
                                  outcome, reviewed_cards, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        request.id,
        request.phrase,
        request.sentOn,
        request.engine,
        JSON.stringify(request.envelopeNames),
        request.reply === null ? null : JSON.stringify(request.reply),
        request.failure,
        request.review?.outcome ?? null,
        request.review === null ? null : JSON.stringify(request.review.cards),
        this.clock.now().toISOString(),
      ],
    );
  }

  async saveReview(requestId: string, review: ChatReview): Promise<void> {
    await this.database.run(
      "UPDATE chat_requests SET outcome = ?, reviewed_cards = ?, updated_at = ? WHERE id = ?",
      [review.outcome, JSON.stringify(review.cards), this.clock.now().toISOString(), requestId],
    );
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryChatRequestRepository implements ChatRequestRepository {
  private readonly requestsById: Map<string, ChatRequest>;

  constructor(seed: readonly ChatRequest[] = []) {
    this.requestsById = new Map(seed.map((request) => [request.id, request]));
  }

  async list(): Promise<ChatRequest[]> {
    return [...this.requestsById.values()];
  }

  async save(request: ChatRequest): Promise<void> {
    this.requestsById.set(request.id, request);
  }

  async saveReview(requestId: string, review: ChatReview): Promise<void> {
    const request = this.requestsById.get(requestId);
    if (request !== undefined) this.requestsById.set(requestId, { ...request, review });
  }
}
