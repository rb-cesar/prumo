import { describe, expect, it } from "vitest";
import type { HistoryMonths, MonthResult } from "@/controllers/cycle.controller";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { monthsView } from "./monthly-history";

const today = "2026-11-25";

function result(month: string, income: number, expense: number, saved: number): MonthResult {
  return {
    month,
    isPartial: month === "2026-11",
    incomeInCents: income * 100,
    expenseInCents: expense * 100,
    savedInCents: saved * 100,
  };
}

const viewOf = (months: Partial<HistoryMonths>) =>
  monthsView({ results: [], saving: null, overrun: null, ...months }, today);

const saving = { closedCount: 3, averageRatio: 0.11, lowestRatio: 0.07, worstMonth: "2026-10" };

describe("monthsView: meses (BR-H01)", () => {
  it("sem meses, não há linhas, nota nem frases", () => {
    expect(viewOf({})).toEqual({ rows: [], partialNote: null, insights: [] });
  });

  it("escreve cada mês em reais inteiros, com a taxa de guardado", () => {
    const { rows } = viewOf({
      results: [result("2026-10", 7000, 5140, 500), result("2026-11", 6200, 3000, 1550)],
    });

    expect(rows[0]).toMatchObject({
      label: "out",
      isPartial: false,
      incomeText: "R$ 7.000",
      expenseText: "R$ 5.140",
      savedText: "R$ 500",
      rateText: "7%",
    });
    expect(rows[1]).toMatchObject({ label: "nov", isPartial: true, rateText: "25%" });
  });

  it("mês sem entrada não tem taxa", () => {
    expect(viewOf({ results: [result("2026-10", 0, 0, 0)] }).rows[0]?.rateText).toBe("—");
  });

  it("avisa até que dia vai o mês atual", () => {
    const { partialNote } = viewOf({ results: [result("2026-11", 100, 0, 0)] });

    expect(partialNote).toBe("* Novembro até o dia 25.");
  });
});

describe("monthsView: frases (BR-H02)", () => {
  it("diz quanto da renda se guarda em média e qual foi o pior mês", () => {
    expect(viewOf({ saving }).insights).toEqual([
      {
        tone: "steel",
        title: "Você guarda 11% da renda",
        text: "Média dos últimos 3 meses fechados. O pior foi out, com 7%.",
      },
    ]);
  });

  it("aponta o envelope que mais passou do limite", () => {
    const leisure = envelopeSchema.parse({
      id: "leisure",
      name: "Lazer",
      budgetInCents: 40000,
      isFixed: false,
    });
    const results = ["2026-08", "2026-09", "2026-10", "2026-11"].map((month) =>
      result(month, 100, 0, 0),
    );

    const { insights } = viewOf({ results, saving, overrun: { envelope: leisure, monthsOver: 3 } });

    expect(insights[1]).toEqual({
      tone: "near",
      title: "Lazer passou do limite em 3 de 4 meses",
      text: "O limite é R$ 400. Vale subir o limite ou rever esses gastos, em vez de estourar de novo.",
    });
  });
});
