import { describe, expect, it } from "vitest";
import type { Envelope } from "../schemas/envelope.schema";
import { newTransactionSchema } from "../schemas/transaction.schema";
import { LedgerService } from "./ledger.service";

const today = "2026-11-13";
const month = "2026-11";
const ledger = new LedgerService();

const groceries: Envelope = {
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
};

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

const mixed = [
  expense("a", "groceries", 10000),
  expense("b", "groceries", 5000, "2026-11-02"),
  expense("c", "leisure", 7000),
  expense("d", "groceries", 9000, "2026-10-30"),
  income("e", 99900),
];
const everything = 10000 + 5000 + 7000 + 9000 + 99900;

describe("LedgerService: recortes encadeados", () => {
  it("soma tudo quando não há recorte", () => {
    expect(ledger.totalInCents(mixed)).toBe(everything);
  });

  it("encadeia mês, tipo e envelope", () => {
    const expensesOfTheMonth = ledger.ofKind(ledger.inMonth(mixed, month), "expense");

    expect(ledger.totalInCents(ledger.ofEnvelope(expensesOfTheMonth, "groceries"))).toBe(15000);
  });

  it("não altera a lista original ao recortar", () => {
    ledger.ofKind(ledger.inMonth(mixed, month), "income");

    expect(ledger.totalInCents(mixed)).toBe(everything);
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
    saving("reserve", 60000, "2026-11-06"),
    income("old-pay", 500000, "2026-10-05"),
    expense("old-rent", "housing", 165000, "2026-10-05"),
  ];

  it("calcula o saldo desde o início, sem reiniciar a cada mês", () => {
    expect(ledger.accountBalanceInCents(history, 100000)).toBe(
      100000 + 620000 + 500000 - 165000 - 165000 - 60000,
    );
  });

  it("sem lançamentos, o saldo é o saldo inicial", () => {
    expect(ledger.accountBalanceInCents([], 420000)).toBe(420000);
  });
});

describe("LedgerService: por envelopes e por intervalo de dias", () => {
  it("fica só com os lançamentos dos envelopes dados e ignora os que não têm envelope", () => {
    const transactions = [
      expense("a", "housing", 165000),
      expense("b", "groceries", 14160),
      expense("c", "leisure", 4800),
      income("salary", 620000),
    ];

    expect(ledger.totalInCents(ledger.ofEnvelopes(transactions, ["groceries", "leisure"]))).toBe(
      18960,
    );
    expect(ledger.totalInCents(ledger.ofEnvelopes(transactions, []))).toBe(0);
  });

  it("conta os dois dias das pontas do intervalo", () => {
    const transactions = [
      expense("a", "groceries", 100, "2026-11-21"),
      expense("b", "groceries", 200, "2026-11-22"),
      expense("c", "groceries", 400, "2026-11-28"),
      expense("d", "groceries", 800, "2026-11-29"),
    ];

    expect(ledger.totalInCents(ledger.between(transactions, "2026-11-22", "2026-11-28"))).toBe(600);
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
