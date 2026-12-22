import { describe, expect, it } from "vitest";
import { expenseOf, incomeOf, makeTask } from "@/tests/records";
import { envelopeSchema } from "../schemas/envelope.schema";
import { FinanceBoardService } from "./finance-board.service";

const today = "2026-11-13";
const service = new FinanceBoardService();

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

const paid = (id: string, envelopeId: string | null, amountInCents: number, closedDate = today) =>
  makeTask({ id, money: expenseOf(amountInCents, envelopeId), closedDate });
const received = (id: string, amountInCents: number, closedDate = today) =>
  makeTask({ id, money: incomeOf(amountInCents), closedDate });

const records = {
  envelopes: [groceries],
  tasks: [
    makeTask({ id: "sem-prazo", money: expenseOf(100) }),
    makeTask({ id: "luz", money: expenseOf(18740), dueDate: today }),
    makeTask({ id: "sem-valor", dueDate: today }),
    received("salary", 620000, "2026-11-05"),
    paid("rent", "housing", 165000, "2026-11-05"),
    paid("market", "groceries", 55000, "2026-11-12"),
    paid("reserve", null, 60000, "2026-11-06"),
    received("old-pay", 500000, "2026-10-05"),
    paid("old-market", "groceries", 165000, "2026-10-05"),
  ],
  openingBalanceInCents: 100000,
};

describe("FinanceBoardService.boardOf", () => {
  it("resume só o mês de hoje e calcula o saldo desde o início", () => {
    expect(service.boardOf(records, today, null)).toMatchObject({
      incomeInCents: 620000,
      expenseInCents: 280000,
      expenseWithoutEnvelopeInCents: 60000,
      accountBalanceInCents: 100000 + 620000 + 500000 - 165000 - 55000 - 165000 - 60000,
      needsOpeningBalance: false,
    });
  });

  it("diz quanto cada envelope gastou no mês e a situação", () => {
    expect(service.boardOf(records, today, null).envelopes).toEqual([
      { envelope: groceries, spentInCents: 55000, remainingInCents: 55000, status: "ok" },
    ]);
  });

  it("ordena o que foi pago e recebido do mais novo ao mais antigo e filtra por envelope", () => {
    const ids = (filter: string | null) =>
      service.boardOf(records, today, filter).entries.map(({ taskId }) => taskId);

    expect(ids(null)).toEqual(["market", "reserve", "salary", "rent", "old-pay", "old-market"]);
    expect(ids("groceries")).toEqual(["market", "old-market"]);
  });

  it("lista as abertas com valor, por prazo", () => {
    const { openTasks } = service.boardOf(records, today, null);

    expect(openTasks.map(({ id }) => id)).toEqual(["luz", "sem-prazo"]);
  });

  it("sem saldo inicial, conta como zero e avisa que falta informar", () => {
    const board = service.boardOf(
      { envelopes: [], tasks: [], openingBalanceInCents: null },
      today,
      null,
    );

    expect([board.accountBalanceInCents, board.needsOpeningBalance]).toEqual([0, true]);
  });
});
