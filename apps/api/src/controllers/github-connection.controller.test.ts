import { hc } from "hono/client";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { createTestApp } from "../tests/test-app.ts";

async function setUp() {
  const { app, key } = await createTestApp();
  const client = hc<AppType>("http://api.test", {
    headers: { Authorization: `Bearer ${key}` },
    fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
  });
  return client.connections.github;
}

const statusOf = async (github: Awaited<ReturnType<typeof setUp>>) =>
  (await (await github.$get()).json()).status;

describe("conexão com o GitHub", () => {
  it("guarda a chave que o GitHub aceita, lista os repositórios e desconecta", async () => {
    const github = await setUp();

    expect((await github.$put({ json: { token: "certa" } })).status).toBe(204);
    expect(await statusOf(github)).toBe("connected");
    const listed = await (await github.repositories.$get()).json();
    expect(listed.repositories).toContain("ana/casa");

    await github.$delete();
    expect(await statusOf(github)).toBe("disconnected");
  });

  it("não guarda a chave recusada", async () => {
    const github = await setUp();

    const response = await github.$put({ json: { token: "errada" } });

    expect(response.status).toBe(422);
    expect(await statusOf(github)).toBe("disconnected");
  });
});
