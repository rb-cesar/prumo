import { describe, expect, it } from "vitest";
import { transactionCatalog } from "./transaction-catalog.ts";

describe("catálogo de finanças", () => {
  it("oferece só o gasto", () => {
    expect(transactionCatalog.map((entry) => entry.name)).toEqual(["createExpense"]);
  });

  it("o gasto espera a confirmação em um cartão", () => {
    expect(transactionCatalog[0]?.behavior).toBe("card");
  });

  it("pede descrição, valor e envelope, todos necessários para confirmar", () => {
    const parameters = Object.entries(transactionCatalog[0]?.parameters ?? {}).map(
      ([name, parameter]) => [name, parameter.type, parameter.required],
    );

    expect(parameters).toEqual([
      ["description", "text", true],
      ["amount", "number", true],
      ["envelopeName", "choice", true],
    ]);
  });

  it("as opções de envelope vêm dos envelopes da pessoa, e não de uma lista fixa", () => {
    expect(transactionCatalog[0]?.parameters.envelopeName).toMatchObject({
      options: "envelopeNames",
    });
  });
});
