import { activityResponseSchema } from "@prumo/shared/schemas/activity.schema";
import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { createTestApp } from "../tests/test-app.ts";

const id = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
const otherId = "c1a7a8f4-6f0b-4b7e-8a51-2f3f0c9d4e33";
const milestoneId = "9d2f6a11-3c4e-4a8b-9b1e-5f7c2d8a4e66";

async function setUp() {
  const { app, key } = await createTestApp();
  const client = hc<AppType>("http://api.test", {
    headers: { Authorization: `Bearer ${key}` },
    fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
  });
  const texts = async () => {
    const response = await (await client.activity.$get()).json();
    return activityResponseSchema.parse(response).items.map(({ text }) => text);
  };
  return { client, texts };
}

describe("/activity", () => {
  it("conta o que aconteceu em frases, do mais novo para o mais antigo", async () => {
    const { client, texts } = await setUp();
    expect(await texts()).toEqual([]);

    await client.tasks.$post({ json: { id, title: "Conta de luz" } });
    await client.tasks[":taskId"].status.$put({
      param: { taskId: id },
      json: { status: "closed" },
    });

    expect(await texts()).toEqual([
      "Você concluiu a tarefa Conta de luz",
      "Você criou a tarefa Conta de luz",
    ]);
  });

  it("uma ação é uma linha, mesmo gerando vários eventos", async () => {
    const { client, texts } = await setUp();
    const task = client.tasks[":taskId"];
    const param = { taskId: id };
    await client.tasks.$post({
      json: { id, title: "Mercado", closedDate: "2026-11-13" },
    });
    await task.$patch({ param, json: { dueDate: "2026-11-20", priority: "high" } });
    // Mexer de novo, logo em seguida, não abre outra linha.
    await task.$patch({ param, json: { title: "Feira" } });

    expect(await texts()).toEqual([
      "Você editou a tarefa Feira",
      "Você criou a tarefa Mercado, já concluída",
    ]);
  });

  it("excluir um milestone não repete uma linha para cada tarefa solta", async () => {
    const { client, texts } = await setUp();
    await client.milestones.$post({ json: { id: milestoneId, title: "Casa", dueDate: null } });
    await client.tasks.$post({ json: { id, title: "Pintar", milestoneId } });
    await client.tasks.$post({ json: { id: otherId, title: "Limpar", milestoneId } });
    await client.milestones[":milestoneId"].$delete({ param: { milestoneId } });

    expect((await texts())[0]).toBe("Você excluiu o milestone Casa");
    expect(await texts()).not.toContain("Você editou a tarefa Pintar");
  });

  it("mostra só as últimas cinco linhas", async () => {
    const { client, texts } = await setUp();
    for (const title of ["1", "2", "3", "4", "5", "6"]) {
      await client.tasks.$post({ json: { id: crypto.randomUUID(), title } });
    }

    expect(await texts()).toHaveLength(5);
    expect((await texts())[0]).toBe("Você criou a tarefa 6");
  });
});
