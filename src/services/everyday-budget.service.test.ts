import { describe, expect, it } from "vitest";
import type { Envelope } from "../schemas/envelope.schema";
import { newTransactionSchema, type Transaction } from "../schemas/transaction.schema";
import { EverydayBudgetService } from "./everyday-budget.service";

const today = "2026-11-13";
const service = new EverydayBudgetService();

const housing: Envelope = { id: "housing", name: "Moradia", budgetInCents: 220000, isFixed: true };
const groceries: Envelope = {
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
};
const leisure: Envelope = { id: "leisure", name: "Lazer", budgetInCents: 40000, isFixed: false };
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

function budgetOf(
  transactions: Transaction[] = [],
  givenEnvelopes: Envelope[] = envelopes,
  onDay = today,
) {
  return service.of(givenEnvelopes, transactions, onDay);
}

describe("EverydayBudgetService: pode gastar hoje (BR-F06 a BR-F08)", () => {
  it("divide o restante do dia a dia pelos dias que faltam, contando hoje", () => {
    const budget = budgetOf([expense("a", "groceries", 10000)]);

    expect(budget).toMatchObject({
      budgetInCents: 150000,
      spentInCents: 10000,
      remainingInCents: 140000,
      daysLeftInMonth: 18,
      hasRoomToSpend: true,
      allowancePerDayInCents: 7777,
    });
  });

  it("arredonda para baixo, em centavos", () => {
    const only = [{ ...groceries, budgetInCents: 10000 }];

    expect(budgetOf([], only, "2026-11-28").allowancePerDayInCents).toBe(3333);
  });

  it("dá zero quando sobra menos de um centavo por dia", () => {
    const only = [{ ...groceries, budgetInCents: 1 }];

    expect(budgetOf([], only, "2026-11-26").allowancePerDayInCents).toBe(0);
  });

  it("no último dia do mês, divide por 1", () => {
    const budget = budgetOf([], envelopes, "2026-11-30");

    expect(budget.daysLeftInMonth).toBe(1);
    expect(budget.allowancePerDayInCents).toBe(150000);
  });

  it.each([
    ["2027-02-01", 28],
    ["2028-02-01", 29],
    ["2027-02-28", 1],
  ])("usa os dias reais do mês em %s", (date, daysLeft) => {
    expect(budgetOf([], envelopes, date).daysLeftInMonth).toBe(daysLeft);
  });

  it("não deixa o dia a dia estourado prometer dinheiro: dá zero e sem folga", () => {
    const budget = budgetOf([expense("a", "groceries", 160000)]);

    expect(budget).toMatchObject({
      remainingInCents: -10000,
      hasRoomToSpend: false,
      allowancePerDayInCents: 0,
    });
  });

  it("um envelope estourado reduz o que sobra nos outros", () => {
    const untouched = budgetOf();
    const overspent = budgetOf([expense("a", "groceries", 120000)]);

    expect(overspent.remainingInCents).toBe(untouched.remainingInCents - 120000);
  });

  it("restante exatamente zero também não tem folga", () => {
    const budget = budgetOf([expense("a", "groceries", 150000)]);

    expect(budget).toMatchObject({
      remainingInCents: 0,
      hasRoomToSpend: false,
      allowancePerDayInCents: 0,
    });
  });

  it("gasto em envelope fixo não muda o valor", () => {
    const budget = budgetOf([expense("rent", "housing", 165000)]);

    expect(budget.remainingInCents).toBe(150000);
  });

  it("gasto de outro mês não conta", () => {
    const budget = budgetOf([expense("a", "groceries", 90000, "2026-10-31")]);

    expect(budget.spentInCents).toBe(0);
  });

  it("sem envelope do dia a dia, o valor é zero", () => {
    expect(budgetOf([], [housing])).toMatchObject({
      hasRoomToSpend: false,
      allowancePerDayInCents: 0,
    });
  });
});

describe("EverydayBudgetService.paceOn: o ritmo do gasto contra o do mês", () => {
  it("está na frente quando gastou uma parte maior do que a parte do mês que já passou", () => {
    const pace = service.paceOn(budgetOf([expense("a", "groceries", 90000)]), today);

    expect(pace).toEqual({ spentRatio: 0.6, monthElapsedRatio: 13 / 30, isAhead: true });
  });

  it("não está na frente quando gastou menos", () => {
    const budget = budgetOf([expense("a", "groceries", 15000)]);

    expect(service.paceOn(budget, today).isAhead).toBe(false);
  });

  it("sem orçamento do dia a dia, a parte gasta é zero", () => {
    expect(service.paceOn(budgetOf([], [housing]), today).spentRatio).toBe(0);
  });
});
