import { describe, expect, it } from "vitest";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { newTransactionSchema } from "@/schemas/transaction.schema";
import { envelopeRowView } from "./envelope-row-view";

const month = "2026-11";

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

function expense(id: string, envelopeId: string, amountInCents: number) {
  return newTransactionSchema.parse({
    id,
    kind: "expense",
    amountInCents,
    date: "2026-11-13",
    description: id,
    envelopeId,
  });
}

describe("envelopeRowView (BR-F04)", () => {
  it("mostra quanto resta e a barra proporcional", () => {
    const view = envelopeRowView(groceries, [expense("a", "groceries", 55000)], month);

    expect(view).toMatchObject({
      spentText: "R$ 550",
      budgetText: "R$ 1.100",
      fillRatio: 0.5,
      status: "ok",
      statusChip: { text: "Restam R$ 550,00", tone: null },
    });
  });

  it("avisa quando está perto do limite", () => {
    const view = envelopeRowView(groceries, [expense("a", "groceries", 95000)], month);

    expect(view.statusChip).toEqual({ text: "Restam R$ 150,00", tone: "near" });
  });

  it("mostra o excesso, positivo, quando estoura, com a barra cheia", () => {
    const view = envelopeRowView(groceries, [expense("a", "groceries", 113500)], month);

    expect(view.statusChip).toEqual({ text: "Estourou R$ 35,00", tone: "neg" });
    expect(view.fillRatio).toBe(1);
  });

  it("gastar exatamente o valor deixa R$ 0,00 sem estouro", () => {
    const view = envelopeRowView(groceries, [expense("a", "groceries", 110000)], month);

    expect(view.statusChip).toEqual({ text: "Restam R$ 0,00", tone: "near" });
  });
});
