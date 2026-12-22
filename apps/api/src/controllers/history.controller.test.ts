import { historyResponseSchema } from "@prumo/shared/schemas/history.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { createTestApp } from "../tests/test-app.ts";

async function setUp() {
  const { app, key } = await createTestApp();
  const headers = { Authorization: `Bearer ${key}` };
  return hc<AppType>("http://api.test", {
    headers,
    fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
  });
}

describe("GET /history", () => {
  it("traz o que foi lançado, concluído e revisado", async () => {
    const client = await setUp();
    const id = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
    await client.tasks.$post({ json: { id, title: "Ligar", placement: "cycle", done: true } });
    await client.cycles.current.review.$put({ json: { worked: "Acordar cedo" } });

    const response = await client.history.$get({ query: {} });
    expect(response.status).toBe(200);
    const history = historyResponseSchema.parse(await response.json());
    expect(history.timeline.events).toMatchObject([{ source: "task", task: { id } }]);
    expect(history.cycles.results).toMatchObject([{ plannedCount: 1, doneCount: 1 }]);
    expect(history.cycles.reviews).toMatchObject([{ cycleLabel: "8 a 14 nov" }]);
  });

  it("recusa um limite que não é um número inteiro positivo", async () => {
    const client = await setUp();
    const response = await client.history.$get({ query: { timelineLimit: "0" } });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ reason: "invalid-limit" });
  });
});
