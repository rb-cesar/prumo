import { describe, expect, it } from "vitest";
import { createFixedClock } from "../infra/clock";
import { createTestDatabase } from "../infra/test-database";
import type { ChatRequest, ChatReview } from "../shared/chat/domain/chat-request";
import {
  type ChatRequestsData,
  createFakeChatRequestsData,
  createSqliteChatRequestsData,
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

const adapters: Array<[string, () => Promise<ChatRequestsData>]> = [
  [
    "SQLite em memória",
    async () => createSqliteChatRequestsData(await createTestDatabase(), clock),
  ],
  ["fake", async () => createFakeChatRequestsData()],
];

describe.each(adapters)("ChatRequestsData (%s)", (_name, createAdapter) => {
  it("começa sem pedidos", async () => {
    const data = await createAdapter();

    expect(await data.listRequests()).toEqual([]);
  });

  it("devolve os pedidos como foram gravados, na ordem, com ou sem resposta", async () => {
    const data = await createAdapter();

    await data.recordRequest(sent);
    await data.recordRequest(failed);

    expect(await data.listRequests()).toEqual([sent, failed]);
  });

  it("anota como os cartões ficaram só no pedido indicado", async () => {
    const data = await createAdapter();
    await data.recordRequest(sent);
    await data.recordRequest(failed);

    await data.recordReview(sent.id, review);

    expect(await data.listRequests()).toEqual([{ ...sent, review }, failed]);
  });
});
