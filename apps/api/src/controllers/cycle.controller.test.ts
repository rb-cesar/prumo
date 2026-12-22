import { taskBoardResponseSchema } from "@prumo/shared/schemas/task.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { createTestApp } from "../tests/test-app.ts";

async function setUp() {
  const { app, key } = await createTestApp();
  const headers = { Authorization: `Bearer ${key}` };
  const client = hc<AppType>("http://api.test", {
    headers,
    fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
  });
  const review = client.cycles.current.review;
  return { client, review };
}

describe("/cycles", () => {
  it("o acerto sem ciclo encerrado não mexe nas tarefas", async () => {
    const { client } = await setUp();
    const id = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
    await client.tasks.$post({ json: { id, title: "Ligar", placement: "cycle" } });
    expect((await client.cycles.settle.$post()).status).toBe(204);
    const board = taskBoardResponseSchema.parse(await (await client.tasks.$get()).json());
    expect(board.tasks).toMatchObject([{ id, cycleStart: "2026-11-08" }]);
  });

  it("salva a revisão do ciclo de hoje, com o que ficou em branco como —", async () => {
    const { review } = await setUp();
    expect(await (await review.$get()).json()).toEqual({ review: null });
    expect((await review.$put({ json: { worked: " Acordar cedo " } })).status).toBe(204);
    expect(await (await review.$get()).json()).toEqual({
      review: {
        cycleStart: "2026-11-08",
        worked: "Acordar cedo",
        hindered: "—",
        changeNext: "—",
        savedOn: "2026-11-13",
      },
    });
  });

  it("recusa a revisão sem resposta nenhuma", async () => {
    const { review } = await setUp();
    const response = await review.$put({ json: { worked: "  " } });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ reason: "review-needs-an-answer" });
  });
});
