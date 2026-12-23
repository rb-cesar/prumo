import { describe, expect, it } from "vitest";
import { groceries } from "../tests/finances.ts";
import { task } from "../tests/tasks.ts";
import { EverydayBudgetService } from "./everyday-budget.service.ts";
import { FinanceBoardService } from "./finance-board.service.ts";
import { LedgerService } from "./ledger.service.ts";

const today = "2026-11-13";
const ledgerService = new LedgerService();
const service = new FinanceBoardService(ledgerService, new EverydayBudgetService(ledgerService));

function paid(
  title: string,
  amountInCents: number,
  closedDate: string,
  envelopeId: string | null = null,
  direction: "expense" | "income" = "expense",
) {
  return task({ title, closedDate, money: { amountInCents, direction, envelopeId } });
}

const records = {
  envelopes: [groceries],
  tasks: [
    paid("salary", 620000, "2026-11-05", null, "income"),
    paid("rent", 165000, "2026-11-05", "housing"),
    paid("market", 55000, "2026-11-12", "groceries"),
    paid("reserve", 60000, "2026-11-06"),
    paid("old-pay", 500000, "2026-10-05", null, "income"),
    paid("old-market", 165000, "2026-10-05", "groceries"),
    task({ money: { amountInCents: 999, direction: "expense", envelopeId: null } }),
  ],
  openingBalanceInCents: 100000,
};

describe("FinanceBoardService.boardOf", () => {
  it("resume só o mês de hoje e calcula o saldo desde o início", () => {
    expect(service.boardOf(records, today)).toMatchObject({
      incomeInCents: 620000,
      expenseInCents: 280000,
      expenseWithoutEnvelopeInCents: 60000,
      accountBalanceInCents: 100000 + 620000 + 500000 - 165000 - 55000 - 165000 - 60000,
      needsOpeningBalance: false,
    });
  });

  it("diz quanto cada envelope gastou no mês e a situação", () => {
    expect(service.boardOf(records, today).envelopes).toEqual([
      { ...groceries, spentInCents: 55000, remainingInCents: 55000, status: "ok" },
    ]);
  });

  it("ordena os lançamentos do mais novo ao mais antigo", () => {
    const { entries } = service.boardOf(records, today);
    expect(entries.map(({ title }) => title)).toEqual([
      "market",
      "reserve",
      "salary",
      "rent",
      "old-pay",
      "old-market",
    ]);
  });

  it("sem saldo inicial, conta como zero e avisa que falta informar", () => {
    const board = service.boardOf({ envelopes: [], tasks: [], openingBalanceInCents: null }, today);

    expect([board.accountBalanceInCents, board.needsOpeningBalance]).toEqual([0, true]);
  });
});
