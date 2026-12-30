import { describe, expect, it } from "vitest";
import { readConfig } from "./config.ts";

const DATABASE_URL = "postgres://user:secret@host:5432/prumo";

describe("readConfig", () => {
  it("lê o endereço do banco, a porta e o fuso", () => {
    expect(readConfig({ DATABASE_URL, PORT: "8080", TIME_ZONE: "UTC" })).toEqual({
      databaseUrl: DATABASE_URL,
      port: 8080,
      timeZone: "UTC",
      ai: null,
      google: null,
    });
    expect(readConfig({ DATABASE_URL })).toMatchObject({
      port: 3000,
      timeZone: "America/Sao_Paulo",
    });
  });

  it("liga a IA quando há endereço; variável vazia não conta", () => {
    expect(readConfig({ DATABASE_URL, AI_URL: "http://ia", AI_API_KEY: "" }).ai).toEqual({
      url: "http://ia",
      apiKey: null,
      timeoutInMs: 10_000,
    });
    expect(readConfig({ DATABASE_URL, AI_URL: "" }).ai).toBeNull();
  });

  it("diz o nome do que falta, sem mostrar valores", () => {
    expect(() => readConfig({})).toThrow(/DATABASE_URL/);
    expect(() => readConfig({ DATABASE_URL, PORT: "x" })).toThrow(/PORT/);
    expect(() => readConfig({ DATABASE_URL, TIME_ZONE: "Marte" })).toThrow(/TIME_ZONE/);
    expect(() => readConfig({ DATABASE_URL: "http://user:secret@host" })).toThrow(/^(?!.*secret)/);
  });
});
