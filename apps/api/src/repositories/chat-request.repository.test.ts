import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ChatRequestMapper } from "../mappers/chat-request.mapper.ts";
import type { ChatRequest } from "../schemas/chat-request.schema.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import {
  type ChatRequestRepository,
  InMemoryChatRequestRepository,
  PostgresChatRequestRepository,
} from "./chat-request.repository.ts";

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase?.drop());
beforeEach(async () => {
  await testDatabase.database`TRUNCATE chat_requests, chat_sessions`;
});

const request = (change: Partial<ChatRequest> = {}): ChatRequest => ({
  id: crypto.randomUUID(),
  sessionId: crypto.randomUUID(),
  phrase: "paguei 45 no mercado",
  mode: "create",
  sentOn: "2026-11-13",
  engine: "rules",
  envelopeNames: ["Mercado"],
  reply: { items: [] },
  failure: null,
  review: null,
  ...change,
});

describe.each<[string, () => ChatRequestRepository]>([
  [
    "Postgres",
    () => new PostgresChatRequestRepository(testDatabase.database, new ChatRequestMapper()),
  ],
  ["memória", () => new InMemoryChatRequestRepository()],
])("pedidos do chat: %s", (_name, createRepository) => {
  it("devolve os da conversa, na ordem, e guarda como os cartões ficaram", async () => {
    const requests = createRepository();
    const first = request();
    const failed = request({
      sessionId: first.sessionId,
      phrase: "e 10 no café",
      reply: null,
      failure: "demorou",
    });
    await requests.save(first);
    await requests.save(failed);
    const review = {
      outcome: "confirmed" as const,
      cards: [{ description: "Mercado", amountInCents: 4500, envelopeName: null, wasMarked: true }],
      tasks: [],
    };
    await requests.saveReview(first.id, review);

    expect(await requests.listOfSession(first.sessionId)).toEqual([{ ...first, review }, failed]);
  });

  it("lista as conversas pela última usada, com a primeira frase de título", async () => {
    const requests = createRepository();
    const older = request({ phrase: "primeira" });
    const newer = request({ phrase: "segunda" });
    await requests.save(older);
    await requests.save(newer);
    await requests.save(request({ sessionId: older.sessionId, phrase: "terceira" }));

    expect(await requests.listSessions()).toEqual([
      { id: older.sessionId, title: "primeira", updatedAt: expect.any(String) },
      { id: newer.sessionId, title: "segunda", updatedAt: expect.any(String) },
    ]);
  });
});
