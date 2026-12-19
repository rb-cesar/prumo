import { describe, expect, it } from "vitest";
import { createTransactionRequestSchema } from "./transaction.schema.ts";

const expense = {
  id: "c1a7a8f4-6f0b-4b7e-8a51-2f3f0c9d4e33",
  kind: "expense",
  description: "Sorvete",
  amountInCents: 1500,
  envelopeId: "groceries",
};
const { envelopeId: _envelopeId, ...withoutEnvelope } = expense;

const reasonOf = (request: unknown) =>
  createTransactionRequestSchema.safeParse(request).error?.issues[0]?.message;

describe("createTransactionRequestSchema (BR-F03)", () => {
  it("aceita um gasto com envelope e uma entrada sem ele", () => {
    expect(reasonOf(expense)).toBeUndefined();
    expect(reasonOf({ ...withoutEnvelope, kind: "income" })).toBeUndefined();
  });

  it.each([
    [{ ...expense, id: "tx-1" }, "invalid-id"],
    [{ ...expense, description: "  " }, "description-required"],
    [{ ...expense, amountInCents: 0 }, "invalid-amount"],
    [{ ...expense, amountInCents: 10.5 }, "invalid-amount"],
    [withoutEnvelope, "expense-needs-envelope"],
    [{ ...expense, envelopeId: null }, "expense-needs-envelope"],
    [{ ...expense, envelopeId: "" }, "expense-needs-envelope"],
    // O aporte só nasce numa meta.
    [{ ...expense, kind: "saving" }, "invalid-kind"],
  ])("recusa %j com o motivo", (request, reason) => {
    expect(reasonOf(request)).toBe(reason);
  });
});
