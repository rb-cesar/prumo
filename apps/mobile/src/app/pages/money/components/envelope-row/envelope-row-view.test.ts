import { describe, expect, it } from "vitest";
import type { EnvelopeStatus } from "@/controllers/transaction.controller";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { envelopeRowView } from "./envelope-row-view";

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

/** A linha de Mercado com o gasto e a situação que o controller calcularia. */
function rowOf(spentInCents: number, status: EnvelopeStatus) {
  const remainingInCents = groceries.budgetInCents - spentInCents;
  return envelopeRowView({ envelope: groceries, spentInCents, remainingInCents, status });
}

describe("envelopeRowView (BR-F04)", () => {
  it("mostra quanto resta e a barra proporcional", () => {
    const view = rowOf(55000, "ok");

    expect(view).toMatchObject({
      spentText: "R$ 550",
      budgetText: "R$ 1.100",
      fillRatio: 0.5,
      status: "ok",
      statusChip: { text: "Restam R$ 550,00", tone: null },
    });
  });

  it("avisa quando está perto do limite", () => {
    const view = rowOf(95000, "near-limit");

    expect(view.statusChip).toEqual({ text: "Restam R$ 150,00", tone: "near" });
  });

  it("mostra o excesso, positivo, quando estoura, com a barra cheia", () => {
    const view = rowOf(113500, "over-budget");

    expect(view.statusChip).toEqual({ text: "Estourou R$ 35,00", tone: "neg" });
    expect(view.fillRatio).toBe(1);
  });

  it("gastar exatamente o valor deixa R$ 0,00 sem estouro", () => {
    const view = rowOf(110000, "near-limit");

    expect(view.statusChip).toEqual({ text: "Restam R$ 0,00", tone: "near" });
  });
});
