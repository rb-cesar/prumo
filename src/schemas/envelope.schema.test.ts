import { describe, expect, it } from "vitest";
import { handleError } from "../helpers/handle-error";
import { parseWith } from "./_schema.base";
import { type Envelope, envelopeSchema } from "./envelope.schema";

const groceries: Envelope = {
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
};

async function reasonOfRejection(input: Envelope): Promise<string | undefined> {
  const outcome = await handleError(async () => parseWith(envelopeSchema, input));
  return outcome.ok ? undefined : outcome.reason;
}

describe("envelope: criação", () => {
  it("guarda o nome sem espaços nas pontas", () => {
    expect(parseWith(envelopeSchema, { ...groceries, name: "  Mercado  " }).name).toBe("Mercado");
  });

  it("recusa envelope sem nome", async () => {
    expect(await reasonOfRejection({ ...groceries, name: "   " })).toBe("name-required");
  });

  it.each([0, -100, 10.5])("recusa valor mensal %s", async (budgetInCents) => {
    expect(await reasonOfRejection({ ...groceries, budgetInCents })).toBe("invalid-amount");
  });

  it("devolve o mesmo registro que recebeu", () => {
    expect(parseWith(envelopeSchema, groceries)).toEqual(groceries);
  });
});
