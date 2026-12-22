import { describe, expect, it } from "vitest";
import { expenseOf, makeTask } from "@/tests/records";
import type { Envelope } from "../schemas/envelope.schema";
import { type LedgerEntry, LedgerService } from "./ledger.service";

const today = "2026-11-13";
const month = "2026-11";
const ledger = new LedgerService();

const groceries: Envelope = {
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
};

function entry(
  taskId: string,
  direction: LedgerEntry["direction"],
  amountInCents: number,
  date = today,
  envelopeId: string | null = null,
): LedgerEntry {
  return { taskId, title: taskId, direction, amountInCents, date, envelopeId };
}
const expense = (id: string, envelopeId: string | null, amountInCents: number, date = today) =>
  entry(id, "expense", amountInCents, date, envelopeId);
const income = (id: string, amountInCents: number, date = today) =>
  entry(id, "income", amountInCents, date);

const mixed = [
  expense("a", "groceries", 10000),
  expense("b", "groceries", 5000, "2026-11-02"),
  expense("c", "leisure", 7000),
  expense("d", "groceries", 9000, "2026-10-30"),
  income("e", 99900),
];

describe("LedgerService: o que conta", () => {
  it("só tarefa fechada com valor é dinheiro que andou, no dia em que foi fechada", () => {
    const tasks = [
      makeTask({ id: "a-pagar", money: expenseOf(100) }),
      makeTask({ id: "sem-valor", closedDate: today }),
      makeTask({ id: "pago", money: expenseOf(4500, "groceries"), closedDate: "2026-11-12" }),
    ];

    expect(ledger.entriesOf(tasks)).toEqual([expense("pago", "groceries", 4500, "2026-11-12")]);
  });

  it("encadeia mês, envelope e sentido", () => {
    const ofTheMonth = ledger.inMonth(mixed, month);

    expect(ledger.totalInCents(ledger.ofEnvelope(ofTheMonth, "groceries"), "expense")).toBe(15000);
    expect(ledger.totalInCents(ofTheMonth, "income")).toBe(99900);
  });
});

describe("LedgerService: gasto do envelope (BR-F04)", () => {
  it("soma só os gastos do envelope no mês", () => {
    expect(ledger.spentInEnvelope(mixed, "groceries", month)).toBe(15000);
  });
});

describe("LedgerService: totais e saldo (BR-F05)", () => {
  const history = [
    income("salary", 620000, "2026-11-05"),
    expense("rent", "housing", 165000, "2026-11-05"),
    expense("reserve", null, 60000, "2026-11-06"),
    income("old-pay", 500000, "2026-10-05"),
    expense("old-rent", "housing", 165000, "2026-10-05"),
  ];

  it("calcula o saldo desde o início, sem reiniciar a cada mês", () => {
    expect(ledger.accountBalanceInCents(history, 100000)).toBe(
      100000 + 620000 + 500000 - 165000 - 165000 - 60000,
    );
  });

  it("sem nada pago ou recebido, o saldo é o saldo inicial", () => {
    expect(ledger.accountBalanceInCents([], 420000)).toBe(420000);
  });
});

describe("LedgerService: situação do envelope (BR-F04)", () => {
  it("está ok bem abaixo do limite", () => {
    expect(ledger.envelopeStatus(groceries, 50000)).toBe("ok");
  });

  it("fica perto do limite a partir de 85% do valor", () => {
    expect(ledger.envelopeStatus(groceries, 93499)).toBe("ok");
    expect(ledger.envelopeStatus(groceries, 93500)).toBe("near-limit");
  });

  it("gastar exatamente o valor é perto do limite, não estouro", () => {
    expect(ledger.envelopeStatus(groceries, 110000)).toBe("near-limit");
    expect(ledger.remainingInEnvelope(groceries, 110000)).toBe(0);
  });

  it("estoura só quando passa do valor, e o restante fica negativo", () => {
    expect(ledger.envelopeStatus(groceries, 110001)).toBe("over-budget");
    expect(ledger.remainingInEnvelope(groceries, 113500)).toBe(-3500);
  });

  it("calcula o que ainda cabe", () => {
    expect(ledger.remainingInEnvelope(groceries, 40000)).toBe(70000);
  });
});
