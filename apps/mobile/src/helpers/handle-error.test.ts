import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "./application-error";
import { handleError } from "./handle-error";

describe("handleError", () => {
  it("entrega o que o trabalho devolveu", async () => {
    expect(await handleError(async () => 42)).toEqual({ ok: true, data: 42 });
  });

  it("transforma o erro esperado em resultado com o motivo", async () => {
    const invalid = await handleError(async () => {
      throw new ValidationError("title-required");
    });
    const missing = await handleError(async () => {
      throw new NotFoundError("goal-not-found");
    });

    expect(invalid).toEqual({ ok: false, reason: "title-required" });
    expect(missing).toEqual({ ok: false, reason: "goal-not-found" });
  });

  it("deixa passar o erro inesperado", async () => {
    const work = handleError(async () => {
      throw new Error("o banco caiu");
    });

    await expect(work).rejects.toThrow("o banco caiu");
  });
});
