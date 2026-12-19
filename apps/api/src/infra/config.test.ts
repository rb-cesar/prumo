import { describe, expect, it } from "vitest";
import { readConfig } from "./config.ts";

const DATABASE_URL = "postgres://user:secret@host:5432/prumo";

describe("readConfig", () => {
  it("lê o endereço do banco e a porta", () => {
    expect(readConfig({ DATABASE_URL, PORT: "8080" })).toEqual({
      databaseUrl: DATABASE_URL,
      port: 8080,
    });
    expect(readConfig({ DATABASE_URL }).port).toBe(3000);
  });

  it("diz o nome do que falta, sem mostrar valores", () => {
    expect(() => readConfig({})).toThrow(/DATABASE_URL/);
    expect(() => readConfig({ DATABASE_URL, PORT: "x" })).toThrow(/PORT/);
    expect(() => readConfig({ DATABASE_URL: "http://user:secret@host" })).toThrow(/^(?!.*secret)/);
  });
});
