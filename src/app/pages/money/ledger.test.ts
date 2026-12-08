import { describe, expect, it } from "vitest";
import type { FinanceBoard } from "@/controllers/transaction.controller";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { newTransactionSchema } from "@/schemas/transaction.schema";
import { monthSummaryView, transactionDayGroups } from "./use-money-page";

const today = "2026-11-13";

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
  const board: FinanceBoard = {
    today,
    incomeInCents: 620000,
    expenseInCents: 165000,
    savedInCents: 60000,
    accountBalanceInCents: 420000,
    needsOpeningBalance: false,
    envelopes: [],
    transactions: [],
  };

  it("mostra o mês em reais inteiros e o saldo com centavos", () => {
    expect(monthSummaryView(board)).toEqual({
      incomeText: "R$ 6.200",
      expenseText: "R$ 1.650",
      savedText: "R$ 600",
      accountBalanceText: "R$ 4.200,00",
    });
  });
});

describe("Finanças: lista de lançamentos (BR-F09)", () => {
  /** Já do mais novo para o mais antigo, como o controller entrega. */
  const ledger = [
    saving("goal", 30000, "2026-11-13"),
    income("pay", 50000, "2026-11-12"),
    expense("a", "leisure", 2000, "2026-11-12"),
    expense("old", "groceries", 1000, "2026-11-10"),
  ];

  it("agrupa por dia, na ordem recebida, com nome do dia", () => {
    const groups = transactionDayGroups(ledger, envelopes, today);

    expect(groups.map((group) => group.dayText)).toEqual(["Hoje", "Ontem", "ter, 10 nov"]);
    expect(groups[1]?.rows.map((row) => row.id)).toEqual(["pay", "a"]);
  });

  it("mostra a categoria e o sinal de cada tipo", () => {
    const rows = transactionDayGroups(ledger, envelopes, today).flatMap((group) => group.rows);

    expect(rows.map((row) => [row.categoryName, row.signedAmountText])).toEqual([
      ["Aporte em meta", "− R$ 300,00"],
      ["Receita", "+ R$ 500,00"],
      ["Lazer", "− R$ 20,00"],
      ["Mercado", "− R$ 10,00"],
    ]);
  });
});
