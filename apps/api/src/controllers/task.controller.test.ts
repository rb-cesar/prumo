import { taskListResponseSchema } from "@prumo/shared/schemas/task.schema";
import { taskEventListResponseSchema } from "@prumo/shared/schemas/task-event.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { createTestApp } from "../tests/test-app.ts";

/* Hoje nos testes: 13/11/2026, sexta. */

const id = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
const unknownId = "c1a7a8f4-6f0b-4b7e-8a51-2f3f0c9d4e33";
const internet = {
  id,
  title: "Pagar a internet",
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
  const tasks = async () =>
    taskListResponseSchema.parse(await (await client.tasks.$get()).json()).tasks;
  const finances = async () => (await client.finances.$get()).json();
  const task = client.tasks[":taskId"];
  const param = { taskId: id };
  const events = async () =>
    taskEventListResponseSchema.parse(await (await task.events.$get({ param })).json()).events;
  return { client, send, tasks, finances, events, task, param };
}

describe("/tasks", () => {
  it("cria, lê com o que é calculado, edita e exclui", async () => {
    const { client, tasks, events, task, param } = await setUp();
    expect((await client.tasks.$post({ json: internet })).status).toBe(201);
    expect(await tasks()).toMatchObject([
      { id, status: "open", priority: "medium", overdueDays: 1, isForToday: true },
    ]);

    await task.$patch({ param, json: { dueTime: "10:00" } });
    expect((await task.$patch({ param, json: { dueDate: null } })).status).toBe(204);
    expect(await tasks()).toMatchObject([{ dueDate: null, dueTime: null, isForToday: false }]);
    // Pedir o que já está gravado não vira evento.
    await task.$patch({ param, json: { title: internet.title } });
    expect((await events()).map(({ kind }) => kind)).toEqual(["edited", "edited", "created"]);

    expect((await task.$delete({ param })).status).toBe(204);
    expect(await tasks()).toEqual([]);
  });

  it("fechar com valor é pagar hoje; reabrir desfaz", async () => {
    const { client, tasks, finances, events, task, param } = await setUp();
    await client["opening-balance"].$put({ json: { amountInCents: 100000 } });
    await client.tasks.$post({ json: internet });

    const json = { status: "closed" } as const;
    expect((await task.status.$put({ param, json })).status).toBe(204);
    // Repetir o pedido não paga de novo.
    await task.status.$put({ param, json });
    expect(await finances()).toMatchObject({ accountBalanceInCents: 90010 });
    expect(await tasks()).toMatchObject([{ status: "closed", closedDate: "2026-11-13" }]);

    await task.status.$put({ param, json: { status: "open" } });
    expect(await finances()).toMatchObject({ accountBalanceInCents: 100000, entries: [] });
    expect((await events()).map(({ kind }) => kind)).toEqual(["reopened", "closed", "created"]);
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
    ["POST", "/tasks", { ...internet, closedDate: "2026-11-14" }, 422, "closed-date-in-future"],
    [
      "POST",
      "/tasks",
      { ...internet, money: { ...internet.money, envelopeId: "viagens" } },
      404,
      "envelope-not-found",
    ],
    ["POST", "/tasks", { ...internet, milestoneId: unknownId }, 404, "milestone-not-found"],
    ["PUT", "/tasks/nope/status", { status: "open" }, 422, "task-not-found"],
    ["PUT", `/tasks/${unknownId}/status`, { status: "open" }, 404, "task-not-found"],
  ])("%s %s com %j é recusado com %s e o motivo", async (method, path, body, status, reason) => {
    const { send } = await setUp();
    const response = await send(method, path, body);
    expect([response.status, await response.json()]).toEqual([status, { reason }]);
  });

  it("editar não deixa a tarefa incoerente", async () => {
    const { client, send } = await setUp();
    await client.tasks.$post({ json: { id, title: "Ligar" } });
    const response = await send("PATCH", `/tasks/${id}`, { closedDate: "2026-11-13" });
    expect(await response.json()).toEqual({ reason: "closed-date-mismatch" });
  });
});
