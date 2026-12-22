import { taskBoardResponseSchema } from "@prumo/shared/schemas/task.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { createTestApp } from "../tests/test-app.ts";

/* O "hoje" dos testes é 2026-11-13, uma sexta: o ciclo vai de 8 a 14 de novembro. */

const id = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
const transactionId = "c1a7a8f4-6f0b-4b7e-8a51-2f3f0c9d4e33";
const internet = {
  id,
  title: "Pagar a internet",
  placement: "cycle",
  dueDate: "2026-11-12",
  money: { amountInCents: 9990, direction: "expense", envelopeId: null },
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
  const board = async () => taskBoardResponseSchema.parse(await (await client.tasks.$get()).json());
  const finances = async () => (await client.finances.$get()).json();
  const task = client.tasks[":taskId"];
  const param = { taskId: id };
  return { client, send, board, finances, task, param };
}

describe("/tasks", () => {
  it("cria, lê com o que é calculado e exclui", async () => {
    const { client, board, task, param } = await setUp();
    expect((await client.tasks.$post({ json: internet })).status).toBe(201);

    const read = await board();
    expect(read.cycle).toMatchObject({ label: "8 a 14 nov", plannedCount: 1, daysLeft: 1 });
    expect(read.tasks).toMatchObject([
      { id, stage: "todo", priority: "medium", overdueDays: 1, cycleLabel: "8 a 14 nov" },
    ]);
    expect(read.agenda).toEqual({
      focusTaskIds: [id],
      upcomingTaskIds: [],
      amountDueSoonInCents: 9990,
    });

    expect((await task.$delete({ param })).status).toBe(204);
    expect((await board()).tasks).toEqual([]);
  });

  it("concluir com lançamento sai do saldo; reabrir desfaz (BR-T03)", async () => {
    const { client, board, finances, task, param } = await setUp();
    await client["opening-balance"].$put({ json: { amountInCents: 100000 } });
    await client.tasks.$post({ json: internet });

    const question = await (await task.completion.$get({ param })).json();
    expect(question.completion?.envelopes.map((envelope) => envelope.id)).toEqual([
      "housing",
      "groceries",
      "leisure",
    ]);

    const posting = { transactionId, envelopeId: "housing" };
    const json = { stage: "done", posting } as const;
    expect((await task.stage.$put({ param, json })).status).toBe(204);
    // Repetir o pedido não lança de novo.
    expect((await task.stage.$put({ param, json })).status).toBe(204);
    expect(await finances()).toMatchObject({
      accountBalanceInCents: 90010,
      transactions: [{ id: transactionId, taskId: id, description: "Pagar a internet" }],
    });
    expect((await board()).tasks).toMatchObject([{ stage: "done", doneDate: "2026-11-13" }]);

    await task.stage.$put({ param, json: { stage: "todo" } });
    expect(await finances()).toMatchObject({ accountBalanceInCents: 100000, transactions: [] });
    expect((await board()).tasks).toMatchObject([{ stage: "todo", doneDate: null }]);
  });

  it("a que já foi feita nasce concluída no ciclo, e não pergunta nada", async () => {
    const { client, board, task, param } = await setUp();
    await client.tasks.$post({ json: { ...internet, placement: "backlog", done: true } });
    expect((await board()).tasks).toMatchObject([{ stage: "done", cycleStart: "2026-11-08" }]);
    expect(await (await task.completion.$get({ param })).json()).toEqual({ completion: null });
  });

  it("vai para o backlog e volta; Fazendo vira A fazer (BR-T07)", async () => {
    const { client, board, task, param } = await setUp();
    await client.tasks.$post({ json: internet });
    await task.stage.$put({ param, json: { stage: "doing" } });
    await task.placement.$put({ param, json: { placement: "backlog" } });
    expect((await board()).tasks).toMatchObject([{ stage: "todo", cycleStart: null }]);
    await task.placement.$put({ param, json: { placement: "cycle" } });
    expect((await board()).tasks).toMatchObject([{ cycleStart: "2026-11-08" }]);
  });

  it.each([
    ["POST", "/tasks", { ...internet, title: " " }, 422, "title-required"],
    [
      "POST",
      "/tasks",
      { ...internet, dueDate: null, dueTime: "10:00" },
      422,
      "time-needs-due-date",
    ],
    [
      "POST",
      "/tasks",
      { ...internet, money: { ...internet.money, envelopeId: "viagens" } },
      404,
      "envelope-not-found",
    ],
    ["PUT", "/tasks/nope/stage", { stage: "todo" }, 422, "task-not-found"],
    ["PUT", `/tasks/${transactionId}/stage`, { stage: "todo" }, 404, "task-not-found"],
  ])("%s %s com %j é recusado com %s e o motivo", async (method, path, body, status, reason) => {
    const { send } = await setUp();
    const response = await send(method, path, body);
    expect([response.status, await response.json()]).toEqual([status, { reason }]);
  });

  it.each([
    ["stage", { stage: "doing" }, "doing-only-in-cycle"],
    [
      "stage",
      { stage: "done", posting: { transactionId, envelopeId: null } },
      "expense-needs-envelope",
    ],
  ])("no backlog, %s com %j é recusado", async (path, body, reason) => {
    const { client, send } = await setUp();
    await client.tasks.$post({ json: { ...internet, placement: "backlog" } });
    const response = await send("PUT", `/tasks/${id}/${path}`, body);
    expect([response.status, await response.json()]).toEqual([422, { reason }]);
  });

  it("a feita não vai para o backlog", async () => {
    const { client, send } = await setUp();
    await client.tasks.$post({ json: { ...internet, done: true } });
    const response = await send("PUT", `/tasks/${id}/placement`, { placement: "backlog" });
    expect(await response.json()).toEqual({ reason: "done-task-stays-in-cycle" });
  });
});
