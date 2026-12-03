import { z } from "zod";
import type { ChatRequest, ChatReview } from "../domain/chat/chat-request";
import type { Clock } from "../infra/clock";
import type { SqlDatabase } from "../infra/database/sql-database";

/** O que o app enxerga do histórico do chat. As telas só gravam: ainda não há tela que o mostre. */
export type ChatRequestsRepository = {
  listRequests(): Promise<ChatRequest[]>;
  recordRequest(request: ChatRequest): Promise<void>;
  recordReview(requestId: string, review: ChatReview): Promise<void>;
};

// ---------------------------------------------------------------- linha do banco

const textListSchema = z.array(z.string());

const reviewedCardsSchema = z.array(
  z.object({
    description: z.string(),
    amountInCents: z.number().int().nullable(),
    envelopeName: z.string().nullable(),
    wasMarked: z.boolean(),
  }),
);

const requestRowSchema = z.object({
  id: z.string(),
  phrase: z.string(),
  sent_on: z.string(),
  engine: z.enum(["rules", "trained-model"]),
  envelope_names: z.string(),
  reply: z.string().nullable(),
  failure: z.string().nullable(),
  outcome: z.enum(["confirmed", "cancelled"]).nullable(),
  reviewed_cards: z.string().nullable(),
});

function requestFromRow(unknownRow: unknown): ChatRequest {
  const row = requestRowSchema.parse(unknownRow);
  return {
    id: row.id,
    phrase: row.phrase,
    sentOn: row.sent_on,
    engine: row.engine,
    envelopeNames: textListSchema.parse(JSON.parse(row.envelope_names)),
    reply: row.reply === null ? null : JSON.parse(row.reply),
    failure: row.failure,
    review:
      row.outcome === null || row.reviewed_cards === null
        ? null
        : {
            outcome: row.outcome,
            cards: reviewedCardsSchema.parse(JSON.parse(row.reviewed_cards)),
          },
  };
}

// ---------------------------------------------------------------- adaptador SQLite

export function createSqliteChatRequestsRepository(
  database: SqlDatabase,
  clock: Clock,
): ChatRequestsRepository {
  return {
    async listRequests() {
      const rows = await database.queryAll<unknown>(
        `SELECT id, phrase, sent_on, engine, envelope_names, reply, failure, outcome, reviewed_cards
           FROM chat_requests WHERE deleted_at IS NULL ORDER BY rowid`,
      );
      return rows.map(requestFromRow);
    },

    async recordRequest(request) {
      await database.run(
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
          clock.now().toISOString(),
        ],
      );
    },

    async recordReview(requestId, review) {
      await database.run(
        "UPDATE chat_requests SET outcome = ?, reviewed_cards = ?, updated_at = ? WHERE id = ?",
        [review.outcome, JSON.stringify(review.cards), clock.now().toISOString(), requestId],
      );
    },
  };
}

// ---------------------------------------------------------------- fake para testes

export function createFakeChatRequestsRepository(): ChatRequestsRepository {
  const requestsById = new Map<string, ChatRequest>();
  return {
    async listRequests() {
      return [...requestsById.values()];
    },
    async recordRequest(request) {
      requestsById.set(request.id, request);
    },
    async recordReview(requestId, review) {
      const request = requestsById.get(requestId);
      if (request !== undefined) requestsById.set(requestId, { ...request, review });
    },
  };
}
