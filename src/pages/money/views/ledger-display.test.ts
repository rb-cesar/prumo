import { describe, expect, it } from "vitest";
import { Envelope } from "../../../domain/finance/envelope";
import { Ledger } from "../../../domain/finance/ledger";
import { Transaction } from "../../../domain/finance/transaction";
import { LedgerDisplay } from "./ledger-display";

const today = "2026-11-13";
const month = "2026-11";

const housing = Envelope.fromRecord({
  id: "housing",
  name: "Moradia",
  budgetInCents: 220000,
  isFixed: true,
});
const groceries = Envelope.fromRecord({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});
const leisure = Envelope.fromRecord({
  id: "leisure",
  name: "Lazer",
  budgetInCents: 40000,
  isFixed: false,
});
const envelopes = [housing, groceries, leisure];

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

const displayOf = (ledger: Ledger) => new LedgerDisplay(ledger);

describe("LedgerDisplay: linha do envelope (BR-F04)", () => {
  it("mostra quanto resta e a barra proporcional", () => {
    const view = displayOf(new Ledger([expense("a", "groceries", 55000)])).toEnvelopeRowView(
      groceries,
      month,
    );

    expect(view).toMatchObject({
      spentText: "R$ 550",
      budgetText: "R$ 1.100",
      fillRatio: 0.5,
      status: "ok",
      statusChip: { text: "Restam R$ 550,00", tone: null },
    });
  });

  it("avisa quando está perto do limite", () => {
    const view = displayOf(new Ledger([expense("a", "groceries", 95000)])).toEnvelopeRowView(
      groceries,
      month,
    );

    expect(view.statusChip).toEqual({ text: "Restam R$ 150,00", tone: "near" });
  });

  it("mostra o excesso, positivo, quando estoura, com a barra cheia", () => {
    const view = displayOf(new Ledger([expense("a", "groceries", 113500)])).toEnvelopeRowView(
      groceries,
      month,
    );

    expect(view.statusChip).toEqual({ text: "Estourou R$ 35,00", tone: "neg" });
    expect(view.fillRatio).toBe(1);
  });

  it("gastar exatamente o valor deixa R$ 0,00 sem estouro", () => {
    const view = displayOf(new Ledger([expense("a", "groceries", 110000)])).toEnvelopeRowView(
      groceries,
      month,
    );

    expect(view.statusChip).toEqual({ text: "Restam R$ 0,00", tone: "near" });
  });
});

describe("LedgerDisplay: resumo do mês (BR-F05)", () => {
  const ledger = new Ledger([
    income("salary", 620000, "2026-11-05"),
    expense("rent", "housing", 165000, "2026-11-05"),
    saving("reserve", 60000, "2026-11-06"),
    income("old-pay", 500000, "2026-10-05"),
    expense("old-rent", "housing", 165000, "2026-10-05"),
  ]);

  it("resume só o mês pedido, em reais inteiros", () => {
    expect(displayOf(ledger).toMonthSummaryView(0, month)).toMatchObject({
      incomeText: "R$ 6.200",
      expenseText: "R$ 1.650",
      savedText: "R$ 600",
    });
  });

  it("mostra o saldo com centavos no resumo", () => {
    expect(displayOf(new Ledger([])).toMonthSummaryView(420000, month).accountBalanceText).toBe(
      "R$ 4.200,00",
    );
  });
});

describe("LedgerDisplay: lista de lançamentos (BR-F09)", () => {
  const ledger = new Ledger([
    expense("old", "groceries", 1000, "2026-11-10"),
    income("pay", 50000, "2026-11-12"),
    expense("a", "leisure", 2000, "2026-11-12"),
    saving("goal", 30000, "2026-11-13"),
  ]);

  it("agrupa por dia, do mais novo para o mais antigo, com nome do dia", () => {
    const groups = displayOf(ledger).groupedByDay(envelopes, today, null);

    expect(groups.map((group) => group.dayText)).toEqual(["Hoje", "Ontem", "ter, 10 nov"]);
    expect(groups[1]?.rows.map((row) => row.id)).toEqual(["pay", "a"]);
  });

  it("mostra a categoria e o sinal de cada tipo", () => {
    const rows = displayOf(ledger)
      .groupedByDay(envelopes, today, null)
      .flatMap((group) => group.rows);

    expect(rows.map((row) => [row.categoryName, row.signedAmountText])).toEqual([
      ["Aporte em meta", "− R$ 300,00"],
      ["Receita", "+ R$ 500,00"],
      ["Lazer", "− R$ 20,00"],
      ["Mercado", "− R$ 10,00"],
    ]);
  });

  it("filtra por envelope", () => {
    const groups = displayOf(ledger).groupedByDay(envelopes, today, "leisure");

    expect(groups.flatMap((group) => group.rows.map((row) => row.id))).toEqual(["a"]);
  });
});
