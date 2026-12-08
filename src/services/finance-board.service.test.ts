import { describe, expect, it } from "vitest";
import { envelopeSchema } from "../schemas/envelope.schema";
import { newTransactionSchema } from "../schemas/transaction.schema";
import { FinanceBoardService } from "./finance-board.service";

const today = "2026-11-13";
const service = new FinanceBoardService();

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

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

const records = {
  envelopes: [groceries],
  transactions: [
    income("salary", 620000, "2026-11-05"),
    expense("rent", "housing", 165000, "2026-11-05"),
    expense("market", "groceries", 55000, "2026-11-12"),
    saving("reserve", 60000, "2026-11-06"),
    income("old-pay", 500000, "2026-10-05"),
    expense("old-market", "groceries", 165000, "2026-10-05"),
  ],
  openingBalanceInCents: 100000,
};

describe("FinanceBoardService.boardOf", () => {
  it("resume só o mês de hoje e calcula o saldo desde o início", () => {
    expect(service.boardOf(records, today, null)).toMatchObject({
      incomeInCents: 620000,
      expenseInCents: 220000,
      savedInCents: 60000,
      accountBalanceInCents: 100000 + 620000 + 500000 - 165000 - 55000 - 165000 - 60000,
      needsOpeningBalance: false,
    });
  });

  it("diz quanto cada envelope gastou no mês e a situação", () => {
    expect(service.boardOf(records, today, null).envelopes).toEqual([
      { envelope: groceries, spentInCents: 55000, remainingInCents: 55000, status: "ok" },
    ]);
  });

  it("ordena os lançamentos do mais novo ao mais antigo e filtra por envelope", () => {
    const ids = (filter: string | null) =>
      service.boardOf(records, today, filter).transactions.map((transaction) => transaction.id);

    expect(ids(null)).toEqual(["market", "reserve", "salary", "rent", "old-pay", "old-market"]);
    expect(ids("groceries")).toEqual(["market", "old-market"]);
  });

  it("sem saldo inicial, conta como zero e avisa que falta informar", () => {
    const board = service.boardOf(
      { envelopes: [], transactions: [], openingBalanceInCents: null },
      today,
      null,
    );

    expect([board.accountBalanceInCents, board.needsOpeningBalance]).toEqual([0, true]);
  });
});
