import { describe, expect, it } from "vitest";
import { envelopeSchema } from "../../../../schemas/envelope.schema";
import { newTransactionSchema } from "../../../../schemas/transaction.schema";
import { WeeklySpending } from "./weekly-spending";

const today = "2026-11-25";

// Plano semanal: (1.100 + 400) ÷ 30 × 7 = R$ 350.
const envelopes = [
  envelopeSchema.parse({ id: "housing", name: "Moradia", budgetInCents: 220000, isFixed: true }),
  envelopeSchema.parse({ id: "groceries", name: "Mercado", budgetInCents: 110000, isFixed: false }),
  envelopeSchema.parse({ id: "leisure", name: "Lazer", budgetInCents: 40000, isFixed: false }),
];

function expense(id: string, envelopeId: string, reais: number, date: string) {
  return newTransactionSchema.parse({
    id,
    kind: "expense",
    amountInCents: reais * 100,
    date,
    description: "Gasto",
    envelopeId,
  });
}

describe("WeeklySpending (BR-H07)", () => {
  it("soma o dia a dia do ciclo de hoje e compara com o plano semanal", () => {
    const transactions = [
      expense("a", "groceries", 200, "2026-11-22"),
      expense("b", "leisure", 100, "2026-11-24"),
    ];

    expect(new WeeklySpending(envelopes, transactions, today).toView()).toEqual({
      spentText: "R$ 300",
      planText: "R$ 350",
      fillRatio: 300 / 350,
      tone: "near",
    });
  });

  it("não conta moradia, nem gasto de outra semana", () => {
    const transactions = [
      expense("a", "housing", 900, "2026-11-23"),
      expense("b", "groceries", 500, "2026-11-21"),
      expense("c", "groceries", 50, "2026-11-23"),
    ];

    const view = new WeeklySpending(envelopes, transactions, today).toView();

    expect(view.spentText).toBe("R$ 50");
    expect(view.tone).toBe("ok");
  });

  it("fica vermelho acima do plano e a barra enche até o fim", () => {
    const transactions = [expense("a", "groceries", 400, "2026-11-23")];

    expect(new WeeklySpending(envelopes, transactions, today).toView()).toMatchObject({
      fillRatio: 1,
      tone: "over",
    });
  });
});
