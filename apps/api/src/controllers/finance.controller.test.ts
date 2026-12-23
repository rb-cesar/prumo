import { financeResponseSchema } from "@prumo/shared/schemas/finance.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { createTestApp } from "../tests/test-app.ts";

const id = "c1a7a8f4-6f0b-4b7e-8a51-2f3f0c9d4e33";
const iceCream = {
  id,
  title: "Sorvete",
  money: { amountInCents: 1500, direction: "expense", envelopeId: "groceries" },
  closedDate: "2026-11-13",
} as const;

async function setUp() {
  const { app, key } = await createTestApp();
  const headers = { Authorization: `Bearer ${key}` };
  const client = hc<AppType>("http://api.test", {
    headers,
    fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
  });
  const send = (method: string, path: string, body: object) =>
    app.request(path, {
      method,
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const read = async () => (await client.finances.$get()).json();
  return { client, send, read };
}

describe("/finances e /opening-balance", () => {
  it("mostra o que foi pago nas tarefas, e excluir a tarefa desfaz", async () => {
    const { client, read } = await setUp();
    expect(await read()).toMatchObject({ needsOpeningBalance: true, entries: [] });

    const saved = await client["opening-balance"].$put({ json: { amountInCents: 100000 } });
    expect(saved.status).toBe(204);
    expect((await client.tasks.$post({ json: iceCream })).status).toBe(201);

    const finances = await read();
    expect(financeResponseSchema.strict().parse(finances)).toEqual(finances);
    expect(finances).toMatchObject({
      needsOpeningBalance: false,
      accountBalanceInCents: 98500,
      expenseInCents: 1500,
      entries: [{ taskId: id, title: "Sorvete", date: "2026-11-13" }],
    });

    await client.tasks[":taskId"].$delete({ param: { taskId: id } });
    expect(await read()).toMatchObject({ accountBalanceInCents: 100000, entries: [] });
  });

  it("recusa saldo inicial negativo", async () => {
    const { send } = await setUp();
    const response = await send("PUT", "/opening-balance", { amountInCents: -1 });
    expect([response.status, await response.json()]).toEqual([422, { reason: "invalid-amount" }]);
  });
});
