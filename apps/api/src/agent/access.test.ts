import { describe, expect, it } from "vitest";
import { hasAccess } from "./access.ts";

const request = (authorization?: string) =>
  new Request("https://api.test/agents/yuna/eu", {
    ...(authorization && { headers: { Authorization: authorization } }),
  });
const isValid = async (key: string) => key === "prumo_certa";

describe("hasAccess", () => {
  it("só deixa entrar com a chave que vale, no cabeçalho", async () => {
    expect(await hasAccess(request("Bearer prumo_certa"), isValid)).toBe(true);
    expect(await hasAccess(request("Bearer prumo_errada"), isValid)).toBe(false);
    expect(await hasAccess(request(), isValid)).toBe(false);
  });
});
