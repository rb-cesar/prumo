import type {
  ChatMessageResponse,
  ChatPlan,
  ChatSessionResponse,
} from "@prumo/shared/schemas/chat.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import type { PhraseInterpreter } from "../infra/chat-engines/phrase-interpreter.ts";
import { createTestApp } from "../tests/test-app.ts";

const emptyPlan: ChatPlan = {
  requests: [],
  expenses: [],
  tasks: [],
  writtenAmounts: [],
  unsupportedPieces: [],
};

async function setUp(interpreter: PhraseInterpreter | null = null) {
  const { app, key } = await createTestApp(interpreter);
  const client = hc<AppType>("http://api.test", {
    headers: { Authorization: `Bearer ${key}` },
    fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
  });
  const sessionId = crypto.randomUUID();
  const send = async (phrase: string, plan = emptyPlan) => {
    const response = await client.chat.messages.$post({
      json: { requestId: crypto.randomUUID(), sessionId, phrase, plan },
    });
    return (await response.json()) as ChatMessageResponse;
  };
  return { client, sessionId, send };
}

/** Uma IA que só entende "adia o dentista". */
const postpones: PhraseInterpreter = {
  async interpret({ phrase }) {
    if (!phrase.startsWith("adia")) return null;
    return {
      kind: "lookup",
      mode: "edit",
      target: { type: null, name: "dentista", date: null, status: null, amountInCents: null },
      changes: { dueDate: "2027-01-08" },
    };
  },
};

describe("/chat", () => {
  it("um pedido de mudança escrito em Criar só acha e propõe; nada muda", async () => {
    const { client, sessionId, send } = await setUp(postpones);
    const { plan } = await send("preciso ligar para o dentista amanhã");
    await client.chat.plan.confirm.$post({ json: { plan } });
    const before = await (await client.tasks.$get()).json();

    const answer = await send("adia o dentista");

    expect(answer).toMatchObject({ notice: null, board: { cardCount: 0 } });
    const session = await client.chat.sessions[":sessionId"].$get({ param: { sessionId } });
    const { requests } = (await session.json()) as ChatSessionResponse;
    expect(requests.at(-1)).toMatchObject({
      mode: "edit",
      found: [{ type: "task", id: plan.tasks[0]?.id }],
      changes: { dueDate: "2027-01-08" },
    });
    expect(await (await client.tasks.$get()).json()).toEqual(before);
  });

  it("sem a IA, o verbo da frase faz a busca e nada é criado", async () => {
    const { client, sessionId, send } = await setUp();
    const { plan } = await send("preciso ligar para o dentista amanhã");
    await client.chat.plan.confirm.$post({ json: { plan } });

    const answer = await send("apaga o dentista");

    expect(answer).toMatchObject({ engine: "rules", board: { cardCount: 0 } });
    const session = await client.chat.sessions[":sessionId"].$get({ param: { sessionId } });
    const { requests } = (await session.json()) as ChatSessionResponse;
    expect(requests.at(-1)).toMatchObject({
      mode: "delete",
      found: [{ type: "task", id: plan.tasks[0]?.id }],
    });
  });

  it("pesquisa o que existe, guarda o pedido na conversa e não muda nada", async () => {
    const { client, sessionId, send } = await setUp();
    const { plan } = await send("preciso ligar para o dentista amanhã");
    await client.chat.plan.confirm.$post({ json: { plan } });

    const response = await client.chat.lookups.$post({
      json: { requestId: crypto.randomUUID(), sessionId, mode: "delete", phrase: "dentista" },
    });

    expect(await response.json()).toEqual({
      found: [{ type: "task", id: plan.tasks[0]?.id }],
      changes: null,
    });
    const session = await client.chat.sessions[":sessionId"].$get({ param: { sessionId } });
    const { requests } = (await session.json()) as ChatSessionResponse;
    expect(requests.map(({ mode, found }) => [mode, found.length])).toEqual([
      ["create", 0],
      ["delete", 1],
    ]);
  });

  it("monta o plano da frase sem gravar nada", async () => {
    const { client, send } = await setUp();

    const { board, notice, engine } = await send("paguei 45 no mercado");

    expect({ notice, engine }).toEqual({ notice: null, engine: "rules" });
    expect(board).toMatchObject({ cardCount: 1, markedCount: 0 });
    expect(board.expenses[0]).toMatchObject({ amountInCents: 4500 });
    const finances = await (await client.finances.$get()).json();
    expect(JSON.stringify(finances)).not.toContain("4500");
  });

  it("ajusta, confirma, e o gasto e a tarefa passam a existir", async () => {
    const { client, sessionId, send } = await setUp();
    const first = await send("paguei 45 no mercado");
    const { plan } = await send("preciso ligar para o dentista amanhã", first.plan);
    const [expense] = plan.expenses;

    const changed = await client.chat.plan.change.$post({
      json: {
        plan,
        change: {
          type: "change-expense",
          cardId: expense?.id ?? "",
          change: { envelopeId: "groceries" },
        },
      },
    });
    const adjusted = (await changed.json()) as ChatMessageResponse;
    expect(adjusted.board.markedCount).toBe(2);

    const confirmed = await client.chat.plan.confirm.$post({ json: { plan: adjusted.plan } });

    expect(await confirmed.json()).toMatchObject({
      expenses: [{ amountInCents: 4500, envelopeId: "groceries" }],
      tasks: [{}],
    });
    const tasks = await (await client.tasks.$get()).json();
    // O gasto é uma tarefa que já nasce paga; a outra fica aberta.
    expect(tasks.tasks.map(({ status }) => status)).toEqual(["open", "closed"]);
    const session = await client.chat.sessions[":sessionId"].$get({ param: { sessionId } });
    expect(await session.json()).toMatchObject({
      requests: [
        { phrase: "paguei 45 no mercado", outcome: "confirmed", expenses: [{ wasMarked: true }] },
        { outcome: "confirmed", expenses: [] },
      ],
    });
  });

  it("reconferir o plano refaz os avisos com o que foi gravado depois", async () => {
    const { client, send } = await setUp();
    const chooseEnvelope = async ({ plan }: ChatMessageResponse) => {
      const cardId = plan.expenses[0]?.id ?? "";
      const change = {
        type: "change-expense",
        cardId,
        change: { envelopeId: "groceries" },
      } as const;
      const response = await client.chat.plan.change.$post({ json: { plan, change } });
      return (await response.json()) as ChatMessageResponse;
    };
    const first = await chooseEnvelope(await send("paguei 45 no mercado"));
    await client.chat.plan.confirm.$post({ json: { plan: first.plan } });
    const repeated = await chooseEnvelope(await send("paguei 45 no mercado"));
    expect(repeated.board.expenses[0]?.attention).toContainEqual({ kind: "duplicate-today" });
    const [entry] = (await (await client.finances.$get()).json()).entries;
    await client.tasks[":taskId"].$delete({ param: { taskId: entry?.taskId ?? "" } });

    const checked = await client.chat.plan.check.$post({ json: { plan: repeated.plan } });

    const { board } = (await checked.json()) as ChatMessageResponse;
    expect(board.expenses[0]?.attention).toEqual([]);
  });

  it("cancelar não grava, e a conversa aparece na lista", async () => {
    const { client, sessionId, send } = await setUp();
    const { plan } = await send("preciso ligar para o dentista");

    expect((await client.chat.plan.cancel.$post({ json: { plan } })).status).toBe(204);

    expect((await (await client.tasks.$get()).json()).tasks).toEqual([]);
    expect(await (await client.chat.sessions.$get()).json()).toEqual({
      engine: "rules",
      sessions: [
        { id: sessionId, title: "preciso ligar para o dentista", updatedAt: expect.any(String) },
      ],
    });
  });

  it("recusa a frase em branco e a confirmação sem nada marcado", async () => {
    const { client, sessionId } = await setUp();

    const blank = await client.chat.messages.$post({
      json: { requestId: crypto.randomUUID(), sessionId, phrase: " ", plan: emptyPlan },
    });
    const nothing = await client.chat.plan.confirm.$post({ json: { plan: emptyPlan } });

    expect(await blank.json()).toEqual({ reason: "phrase-required" });
    expect(await nothing.json()).toEqual({ reason: "nothing-marked" });
  });
});
