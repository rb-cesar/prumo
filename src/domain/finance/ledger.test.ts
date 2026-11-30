import { describe, expect, it } from "vitest";
import { Ledger } from "./ledger";
import { Transaction } from "./transaction";

const today = "2026-11-13";
const month = "2026-11";

function expense(id: string, envelopeId: string, amountInCents: number, date = today) {
  return Transaction.create({
    id,
    kind: "expense",
    amountInCents,
    date,
    description: id,
    envelopeId,
  });
}
function income(id: string, amountInCents: number, date = today) {
  return Transaction.create({ id, kind: "income", amountInCents, date, description: id });
}
function saving(id: string, amountInCents: number, date = today) {
  return Transaction.create({ id, kind: "saving", amountInCents, date, description: id });
}

describe("Ledger: filtros encadeados", () => {
  const ledger = new Ledger([
    expense("a", "groceries", 10000),
    expense("b", "groceries", 5000, "2026-11-02"),
    expense("c", "leisure", 7000),
    expense("d", "groceries", 9000, "2026-10-30"),
    income("e", 99900),
  ]);

  it("soma tudo quando não há filtro", () => {
    expect(ledger.totalInCents()).toBe(10000 + 5000 + 7000 + 9000 + 99900);
  });

  it("encadeia mês, tipo e envelope", () => {
    expect(ledger.inMonth(month).ofKind("expense").ofEnvelope("groceries").totalInCents()).toBe(
      15000,
    );
  });

  it("não altera o original ao filtrar", () => {
    ledger.inMonth(month).ofKind("income");

    expect(ledger.totalInCents()).toBe(10000 + 5000 + 7000 + 9000 + 99900);
  });
});
describe("Ledger: gasto do envelope (BR-F04)", () => {
  it("soma só os gastos do envelope no mês", () => {
    const ledger = new Ledger([
      expense("a", "groceries", 10000),
      expense("b", "groceries", 5000, "2026-11-02"),
      expense("c", "leisure", 7000),
      expense("d", "groceries", 9000, "2026-10-30"),
      income("e", 99900),
    ]);

    expect(ledger.spentInEnvelope("groceries", month)).toBe(15000);
  });
});

describe("Ledger: totais e saldo (BR-F05)", () => {
  const ledger = new Ledger([
    income("salary", 620000, "2026-11-05"),
    expense("rent", "housing", 165000, "2026-11-05"),
    saving("reserve", 60000, "2026-11-06"),
    income("old-pay", 500000, "2026-10-05"),
    expense("old-rent", "housing", 165000, "2026-10-05"),
  ]);
  it("calcula o saldo desde o início, sem reiniciar a cada mês", () => {
    expect(ledger.accountBalanceInCents(100000)).toBe(
      100000 + 620000 + 500000 - 165000 - 165000 - 60000,
    );
  });

  it("sem lançamentos, o saldo é o saldo inicial", () => {
    expect(new Ledger([]).accountBalanceInCents(420000)).toBe(420000);
  });
});

describe("Ledger: por envelopes e por intervalo de dias", () => {
  it("fica só com os lançamentos dos envelopes dados e ignora os que não têm envelope", () => {
    const income = Transaction.create({
      id: "tx-in",
      kind: "income",
      amountInCents: 620000,
      date: today,
      description: "Salário",
    });
    const ledger = new Ledger([
      expense("a", "housing", 165000),
      expense("b", "groceries", 14160),
      expense("c", "leisure", 4800),
      income,
    ]);

    expect(ledger.ofEnvelopes(["groceries", "leisure"]).totalInCents()).toBe(18960);
    expect(ledger.ofEnvelopes([]).totalInCents()).toBe(0);
  });

  it("conta os dois dias das pontas do intervalo", () => {
    const ledger = new Ledger([
      expense("a", "groceries", 100, "2026-11-21"),
      expense("b", "groceries", 200, "2026-11-22"),
      expense("c", "groceries", 400, "2026-11-28"),
      expense("d", "groceries", 800, "2026-11-29"),
    ]);

    expect(ledger.between("2026-11-22", "2026-11-28").totalInCents()).toBe(600);
  });
});
