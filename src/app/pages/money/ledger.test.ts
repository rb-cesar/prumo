import { describe, expect, it } from "vitest";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { newTransactionSchema } from "@/schemas/transaction.schema";
import { monthSummaryView, transactionDayGroups } from "./use-money-page";

const today = "2026-11-13";
const month = "2026-11";

const housing = envelopeSchema.parse({
  id: "housing",
  name: "Moradia",
  budgetInCents: 220000,
  isFixed: true,
});
const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});
const leisure = envelopeSchema.parse({
  id: "leisure",
  name: "Lazer",
  budgetInCents: 40000,
  isFixed: false,
});
const envelopes = [housing, groceries, leisure];

function expense(id: string, envelopeId: string, amountInCents: number, date = today) {
  return newTransactionSchema.parse({
    id,
    kind: "expense",
    amountInCents,
    date,
    description: id,
    envelopeId,
  });
}
function income(id: string, amountInCents: number, date = today) {
  return newTransactionSchema.parse({ id, kind: "income", amountInCents, date, description: id });
}
function saving(id: string, amountInCents: number, date = today) {
  return newTransactionSchema.parse({ id, kind: "saving", amountInCents, date, description: id });
}

describe("Finanças: resumo do mês (BR-F05)", () => {
  const ledger = [
    income("salary", 620000, "2026-11-05"),
    expense("rent", "housing", 165000, "2026-11-05"),
    saving("reserve", 60000, "2026-11-06"),
    income("old-pay", 500000, "2026-10-05"),
    expense("old-rent", "housing", 165000, "2026-10-05"),
  ];

  it("resume só o mês pedido, em reais inteiros", () => {
    expect(monthSummaryView(ledger, 0, month)).toMatchObject({
      incomeText: "R$ 6.200",
      expenseText: "R$ 1.650",
      savedText: "R$ 600",
    });
  });

  it("mostra o saldo com centavos no resumo", () => {
    expect(monthSummaryView([], 420000, month).accountBalanceText).toBe("R$ 4.200,00");
  });
});

describe("Finanças: lista de lançamentos (BR-F09)", () => {
  const ledger = [
    expense("old", "groceries", 1000, "2026-11-10"),
    income("pay", 50000, "2026-11-12"),
    expense("a", "leisure", 2000, "2026-11-12"),
    saving("goal", 30000, "2026-11-13"),
  ];

  it("agrupa por dia, do mais novo para o mais antigo, com nome do dia", () => {
    const groups = transactionDayGroups(ledger, envelopes, today, null);

    expect(groups.map((group) => group.dayText)).toEqual(["Hoje", "Ontem", "ter, 10 nov"]);
    expect(groups[1]?.rows.map((row) => row.id)).toEqual(["pay", "a"]);
  });

  it("mostra a categoria e o sinal de cada tipo", () => {
    const rows = transactionDayGroups(ledger, envelopes, today, null).flatMap(
      (group) => group.rows,
    );

    expect(rows.map((row) => [row.categoryName, row.signedAmountText])).toEqual([
      ["Aporte em meta", "− R$ 300,00"],
      ["Receita", "+ R$ 500,00"],
      ["Lazer", "− R$ 20,00"],
      ["Mercado", "− R$ 10,00"],
    ]);
  });

  it("filtra por envelope", () => {
    const groups = transactionDayGroups(ledger, envelopes, today, "leisure");

    expect(groups.flatMap((group) => group.rows.map((row) => row.id))).toEqual(["a"]);
  });
});
