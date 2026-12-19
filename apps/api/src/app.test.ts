import { hc } from "hono/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppType } from "./app.ts";
import { NotFoundError, ValidationError } from "./helpers/application-error.ts";
import { createTestApp } from "./tests/test-app.ts";

async function setUp() {
  const { app, accessKeyService, key } = await createTestApp();
  // Endereços só destes testes: os de verdade chegam com cada assunto.
  app.get("/private", (context) => context.json({ ok: true }));
  app.get("/refused", () => {
    throw new ValidationError("due-date-in-past");
  });
  app.get("/missing", () => {
    throw new NotFoundError("goal-not-found");
  });
  app.get("/broken", () => {
    throw new Error("senha do banco: 123");
  });
  const get = (path: string, authorization?: string) =>
    app.request(path, authorization === undefined ? {} : { headers: { authorization } });
  return { app, accessKeyService, key, get };
}

afterEach(() => vi.restoreAllMocks());

describe("API", () => {
  it("responde em /health sem chave", async () => {
    const { get } = await setUp();
    const response = await get("/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("o cliente do Hono conhece os endereços e os formatos pelos tipos", async () => {
    const { app } = await setUp();
    const client = hc<AppType>("http://api.test", {
      fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
    });
    const body: { status: "ok" } = await (await client.health.$get()).json();
    expect(body.status).toBe("ok");
    // @ts-expect-error: endereço que não existe tem de falhar ao conferir os tipos
    expect(client.helth).toBeDefined();
  });

  it.each([
    ["sem chave", undefined],
    ["chave errada", "Bearer prumo_errada"],
    ["chave vazia", "Bearer "],
    ["outro formato", "Basic abc"],
  ])("recusa %s, mesmo num endereço que não existe", async (_case, authorization) => {
    const { get } = await setUp();
    for (const path of ["/private", "/nada"]) {
      const response = await get(path, authorization);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ reason: "invalid-access-key" });
    }
  });

  it("deixa passar a chave que vale, e para de deixar quando é cancelada", async () => {
    const { accessKeyService, key, get } = await setUp();
    expect((await get("/private", `Bearer ${key}`)).status).toBe(200);
    expect((await get("/nada", `Bearer ${key}`)).status).toBe(404);
    await accessKeyService.revoke("Celular");
    expect((await get("/private", `Bearer ${key}`)).status).toBe(401);
  });

  it("responde o pedido recusado com o motivo", async () => {
    const { key, get } = await setUp();
    const refused = await get("/refused", `Bearer ${key}`);
    expect([refused.status, await refused.json()]).toEqual([422, { reason: "due-date-in-past" }]);
    const missing = await get("/missing", `Bearer ${key}`);
    expect([missing.status, await missing.json()]).toEqual([404, { reason: "goal-not-found" }]);
  });

  it("não conta ao app o detalhe de uma falha inesperada", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { key, get } = await setUp();
    const response = await get("/broken", `Bearer ${key}`);
    expect([response.status, await response.json()]).toEqual([500, { reason: "unexpected-error" }]);
    expect(log).toHaveBeenCalledOnce();
  });

  it("/access confirma a chave certa e recusa a errada", async () => {
    const { key, get } = await setUp();
    expect((await get("/access", `Bearer ${key}`)).status).toBe(204);
    expect((await get("/access", "Bearer prumo_errada")).status).toBe(401);
  });

  it("deixa o app chamar de outra origem, e a recusa também chega legível", async () => {
    const { app, get } = await setUp();
    const asked = await app.request("/goals", {
      method: "OPTIONS",
      headers: {
        Origin: "https://localhost",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    });
    expect(asked.status).toBe(204);
    expect(asked.headers.get("Access-Control-Allow-Headers")).toBe("authorization,content-type");
    expect((await get("/goals")).headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});
