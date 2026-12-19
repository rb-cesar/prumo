import { describe, expect, it } from "vitest";
import { expense, groceries, income, saving } from "../tests/finances.ts";
import { CycleService } from "./cycle.service.ts";
import { EverydayBudgetService } from "./everyday-budget.service.ts";
import { FinanceBoardService } from "./finance-board.service.ts";
import { LedgerService } from "./ledger.service.ts";
import { WeeklyPlanService } from "./weekly-plan.service.ts";

const today = "2026-11-13";
const ledgerService = new LedgerService();
const service = new FinanceBoardService(
  ledgerService,
  new EverydayBudgetService(ledgerService),
  new WeeklyPlanService(ledgerService, new CycleService()),
);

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
    expect(service.boardOf(records, today)).toMatchObject({
      incomeInCents: 620000,
      expenseInCents: 220000,
      savedInCents: 60000,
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
    const { transactions } = service.boardOf(records, today);
    expect(transactions.map(({ description }) => description)).toEqual([
      "market",
      "reserve",
      "salary",
      "rent",
      "old-pay",
      "old-market",
    ]);
  });

  it("sem saldo inicial, conta como zero e avisa que falta informar", () => {
    const board = service.boardOf(
      { envelopes: [], transactions: [], openingBalanceInCents: null },
      today,
    );

    expect([board.accountBalanceInCents, board.needsOpeningBalance]).toEqual([0, true]);
  });
});
