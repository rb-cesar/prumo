import { goalListResponseSchema } from "@prumo/shared/schemas/goal.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { dentist, trip } from "../tests/goals.ts";
import { createTestApp } from "../tests/test-app.ts";

const transactionId = "c1a7a8f4-6f0b-4b7e-8a51-2f3f0c9d4e33";

/** O mesmo cliente que o app usa: os pedidos e as respostas são conferidos pelos tipos. */
async function setUp() {
  const { app, key } = await createTestApp();
  const headers = { Authorization: `Bearer ${key}` };
  const client = hc<AppType>("http://api.test", {
    headers,
    fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
  });
  const post = (path: string, body: string) =>
    app.request(path, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body,
    });
  return { client, post };
}

describe("/goals", () => {
  it("cria, guarda, lista no formato combinado e exclui", async () => {
    const { client } = await setUp();
    expect((await client.goals.$post({ json: dentist })).status).toBe(201);
    expect((await client.goals.$post({ json: trip })).status).toBe(201);
    const contributed = await client.goals[":goalId"].contributions.$post({
      param: { goalId: dentist.id },
      json: { transactionId, amountInCents: 20000 },
    });
    expect(contributed.status).toBe(201);

    const list = await (await client.goals.$get()).json();
    expect(goalListResponseSchema.strict().parse(list)).toEqual(list);
    expect(list.goals.map(({ title, savedInCents }) => [title, savedInCents])).toEqual([
      ["Dentista", 20000],
      ["Viagem de julho", 180000],
    ]);

    const removed = await client.goals[":goalId"].$delete({ param: { goalId: dentist.id } });
    expect(removed.status).toBe(204);
    expect((await (await client.goals.$get()).json()).goals).toHaveLength(1);
  });

  it("o cliente só aceita o formato do pedido", async () => {
    const { client } = await setUp();
    // @ts-expect-error: falta o prazo, e isso tem de falhar ao conferir os tipos
    const response = await client.goals.$post({ json: { ...dentist, dueDate: undefined } });
    expect([response.status, await response.json()]).toEqual([422, { reason: "invalid-due-date" }]);
  });

  it.each([
    ["/goals", { ...dentist, title: "" }, 422, "title-required"],
    ["/goals", { ...dentist, dueDate: "2026-11-12" }, 422, "due-date-in-past"],
    ["/goals/nope/contributions", { transactionId, amountInCents: 1 }, 422, "goal-not-found"],
    [`/goals/${trip.id}/contributions`, { transactionId, amountInCents: 0 }, 422, "invalid-amount"],
    [`/goals/${trip.id}/contributions`, { transactionId, amountInCents: 1 }, 404, "goal-not-found"],
  ])("POST %s com %j é recusado com %s e o motivo", async (path, body, status, reason) => {
    const { post } = await setUp();
    const response = await post(path, JSON.stringify(body));
    expect([response.status, await response.json()]).toEqual([status, { reason }]);
  });

  it("um pedido que não é JSON é recusado, sem virar falha da API", async () => {
    const { post } = await setUp();
    const response = await post("/goals", "{quebrado");
    expect([response.status, await response.json()]).toEqual([400, { reason: "invalid-request" }]);
  });
});
