import { describe, expect, it } from "vitest";
import type { ChatRequest, ChatReview } from "../domain/chat/chat-request";
import { createFixedClock } from "../infra/clock";
import { createTestDatabase } from "../infra/database/test-database";
import {
  type ChatRequestsRepository,
  createFakeChatRequestsRepository,
  createSqliteChatRequestsRepository,
} from "./chat-requests";

const clock = createFixedClock("2026-11-30");

const sent: ChatRequest = {
  id: "request-1",
  phrase: "paguei 45 no mercado",
  sentOn: "2026-11-30",
  engine: "trained-model",
  envelopeNames: ["Mercado", "Lazer"],
  reply: {
    items: [
      {
        action: "createExpense",
        sourceText: "paguei 45 no mercado",
        description: "Mercado",
        amountInCents: 4500,
        envelopeName: "Mercado",
      },
    ],
  },
  failure: null,
  review: null,
};

const failed: ChatRequest = {
  ...sent,
  id: "request-2",
  engine: "rules",
  reply: null,
  failure: "Failed to load model",
};

const review: ChatReview = {
  outcome: "confirmed",
  cards: [{ description: "Feira", amountInCents: null, envelopeName: null, wasMarked: false }],
};

const adapters: Array<[string, () => Promise<ChatRequestsRepository>]> = [
  [
    "SQLite em memória",
    async () => createSqliteChatRequestsRepository(await createTestDatabase(), clock),
  ],
  ["fake", async () => createFakeChatRequestsRepository()],
];

describe.each(adapters)("ChatRequestsRepository (%s)", (_name, createAdapter) => {
  it("começa sem pedidos", async () => {
    const repository = await createAdapter();

    expect(await repository.listRequests()).toEqual([]);
  });

  it("devolve os pedidos como foram gravados, na ordem, com ou sem resposta", async () => {
    const repository = await createAdapter();

    await repository.recordRequest(sent);
    await repository.recordRequest(failed);

    expect(await repository.listRequests()).toEqual([sent, failed]);
  });

  it("anota como os cartões ficaram só no pedido indicado", async () => {
    const repository = await createAdapter();
    await repository.recordRequest(sent);
    await repository.recordRequest(failed);

    await repository.recordReview(sent.id, review);

    expect(await repository.listRequests()).toEqual([{ ...sent, review }, failed]);
  });
});
