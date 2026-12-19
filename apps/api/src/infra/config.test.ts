import { describe, expect, it } from "vitest";
import { readConfig } from "./config.ts";

const DATABASE_URL = "postgres://user:secret@host:5432/prumo";

describe("readConfig", () => {
  it("lê o endereço do banco, a porta e o fuso", () => {
    expect(readConfig({ DATABASE_URL, PORT: "8080", TIME_ZONE: "UTC" })).toEqual({
      databaseUrl: DATABASE_URL,
      port: 8080,
      timeZone: "UTC",
    });
    expect(readConfig({ DATABASE_URL })).toMatchObject({
      port: 3000,
      timeZone: "America/Sao_Paulo",
    });
  });

  it("diz o nome do que falta, sem mostrar valores", () => {
    expect(() => readConfig({})).toThrow(/DATABASE_URL/);
    expect(() => readConfig({ DATABASE_URL, PORT: "x" })).toThrow(/PORT/);
    expect(() => readConfig({ DATABASE_URL, TIME_ZONE: "Marte" })).toThrow(/TIME_ZONE/);
    expect(() => readConfig({ DATABASE_URL: "http://user:secret@host" })).toThrow(/^(?!.*secret)/);
  });
});
