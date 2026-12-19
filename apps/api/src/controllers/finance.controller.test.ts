import { financeResponseSchema } from "@prumo/shared/schemas/finance.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { dentist } from "../tests/goals.ts";
import { createTestApp } from "../tests/test-app.ts";

const id = "c1a7a8f4-6f0b-4b7e-8a51-2f3f0c9d4e33";
const iceCream = {
  id,
  kind: "expense",
  description: "Sorvete",
  amountInCents: 1500,
  envelopeId: "groceries",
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

describe("/finances, /transactions e /opening-balance", () => {
  it("lança, informa o saldo, lê no formato combinado e exclui", async () => {
    const { client, read } = await setUp();
    expect(await read()).toMatchObject({ needsOpeningBalance: true, transactions: [] });

    const saved = await client["opening-balance"].$put({ json: { amountInCents: 100000 } });
    expect(saved.status).toBe(204);
    expect((await client.transactions.$post({ json: iceCream })).status).toBe(201);

    const finances = await read();
    expect(financeResponseSchema.strict().parse(finances)).toEqual(finances);
    expect(finances).toMatchObject({
      needsOpeningBalance: false,
      accountBalanceInCents: 98500,
      expenseInCents: 1500,
      transactions: [iceCream],
    });

    const removed = await client.transactions[":transactionId"].$delete({
      param: { transactionId: id },
    });
    expect(removed.status).toBe(204);
    expect(await read()).toMatchObject({ accountBalanceInCents: 100000, transactions: [] });
  });

  it("o aporte numa meta sai do saldo e entra no guardado do mês (BR-M03)", async () => {
    const { client, read } = await setUp();
    await client["opening-balance"].$put({ json: { amountInCents: 100000 } });
    await client.goals.$post({ json: dentist });
    await client.goals[":goalId"].contributions.$post({
      param: { goalId: dentist.id },
      json: { transactionId: id, amountInCents: 20000 },
    });
    expect(await read()).toMatchObject({ accountBalanceInCents: 80000, savedInCents: 20000 });
  });

  it.each([
    ["POST", "/transactions", { ...iceCream, description: "" }, 422, "description-required"],
    ["POST", "/transactions", { ...iceCream, envelopeId: null }, 422, "expense-needs-envelope"],
    ["POST", "/transactions", { ...iceCream, envelopeId: "viagens" }, 404, "envelope-not-found"],
    ["DELETE", "/transactions/nope", {}, 422, "transaction-not-found"],
    ["PUT", "/opening-balance", { amountInCents: -1 }, 422, "invalid-amount"],
  ])("%s %s com %j é recusado com %s e o motivo", async (method, path, body, status, reason) => {
    const { send } = await setUp();
    const response = await send(method, path, body);
    expect([response.status, await response.json()]).toEqual([status, { reason }]);
  });
});
