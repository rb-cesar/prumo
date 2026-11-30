import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../infra/clock";
import { createFakeTransactionsRepository } from "../../repositories/transactions";
import { FinanceActions } from "./finance-actions";
import { financeCatalog } from "./finance-catalog";

describe("catálogo de finanças", () => {
  it("só oferece actions que o grupo sabe executar", () => {
    const actions = new FinanceActions({
      transactions: createFakeTransactionsRepository(),
      clock: createFixedClock("2026-11-13"),
    });

    expect(financeCatalog.filter((entry) => !actions.has(entry.name))).toEqual([]);
  });

  it("oferece o gasto, e não a gravação de vários de uma vez, que é do app", () => {
    expect(financeCatalog.map((entry) => entry.name)).toEqual(["createExpense"]);
  });

  it("o gasto espera a confirmação em um cartão", () => {
    expect(financeCatalog[0]?.behavior).toBe("card");
  });

  it("pede descrição, valor e envelope, todos necessários para confirmar", () => {
    const parameters = Object.entries(financeCatalog[0]?.parameters ?? {}).map(
      ([name, parameter]) => [name, parameter.type, parameter.required],
    );

    expect(parameters).toEqual([
      ["description", "text", true],
      ["amount", "number", true],
      ["envelopeName", "choice", true],
    ]);
  });

  it("as opções de envelope vêm dos envelopes da pessoa, e não de uma lista fixa", () => {
    expect(financeCatalog[0]?.parameters.envelopeName).toMatchObject({
      options: "envelopeNames",
    });
  });
});
