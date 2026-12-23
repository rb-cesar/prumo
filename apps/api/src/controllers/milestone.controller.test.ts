import { milestoneListResponseSchema } from "@prumo/shared/schemas/milestone.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { createTestApp } from "../tests/test-app.ts";

const id = "5d3b3f7e-2b1a-4f43-9a2f-6a0c3a3b9e21";
const taskId = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
const renovation = { id, title: "Reforma do quarto", dueDate: "2026-12-20" };
const paint = {
  id: taskId,
  title: "Comprar a tinta",
  milestoneId: id,
  money: { amountInCents: 20000, direction: "expense", envelopeId: null },
} as const;

async function setUp() {
  const { app, key } = await createTestApp();
  const client = hc<AppType>("http://api.test", {
    headers: { Authorization: `Bearer ${key}` },
    fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
  });
  const read = async () =>
    milestoneListResponseSchema.parse(await (await client.milestones.$get()).json());
  const milestone = client.milestones[":milestoneId"];
  const param = { milestoneId: id };
  return { client, read, milestone, param };
}

describe("/milestones", () => {
  it("soma o andamento e o dinheiro das tarefas dele", async () => {
    const { client, read } = await setUp();
    expect((await client.milestones.$post({ json: renovation })).status).toBe(201);
    await client.tasks.$post({ json: paint });
    await client.tasks.$post({ json: { id: crypto.randomUUID(), title: "Solta" } });

    expect(await read()).toMatchObject({
      today: "2026-11-13",
      looseOpenCount: 1,
      milestones: [
        {
          ...renovation,
          taskCount: 1,
          closedCount: 0,
          progress: 0,
          expense: { plannedInCents: 20000, settledInCents: 0, openInCents: 20000 },
          income: null,
        },
      ],
    });
  });

  it("edita, fecha, reabre e exclui; as tarefas ficam, soltas", async () => {
    const { client, read, milestone, param } = await setUp();
    await client.milestones.$post({ json: renovation });
    await client.tasks.$post({ json: paint });

    await milestone.$patch({ param, json: { title: "Reforma da sala" } });
    await milestone.status.$put({ param, json: { status: "closed" } });
    expect((await read()).milestones).toMatchObject([
      { title: "Reforma da sala", closedDate: "2026-11-13", taskCount: 1 },
    ]);
    await milestone.status.$put({ param, json: { status: "open" } });
    expect((await read()).milestones).toMatchObject([{ closedDate: null }]);

    expect((await milestone.$delete({ param })).status).toBe(204);
    expect(await read()).toMatchObject({ milestones: [], looseOpenCount: 1 });
  });

  it("recusa o que não existe", async () => {
    const { milestone, param } = await setUp();
    const response = await milestone.status.$put({ param, json: { status: "closed" } });
    expect(await response.json()).toEqual({ reason: "milestone-not-found" });
  });
});
