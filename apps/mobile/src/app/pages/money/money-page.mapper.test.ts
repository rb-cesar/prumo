import { describe, expect, it } from "vitest";
import { financesOf, transaction } from "@/tests/finances";
import { taskBoardOf } from "@/tests/tasks";
import { moneyPageMapper } from "./money-page.mapper";

const board = taskBoardOf([]);

/** Já do mais novo para o mais antigo, como a API entrega. */
const ledger = [
  transaction({ id: "goal", kind: "saving", envelopeId: null, amountInCents: 30000 }),
  transaction({ id: "pay", kind: "income", envelopeId: null, date: "2026-11-12" }),
  transaction({ id: "food", date: "2026-11-12", amountInCents: 2000 }),
  transaction({ id: "old", envelopeId: "housing", date: "2026-11-10", amountInCents: 1000 }),
];

const viewOf = (filterId: string | null = null) =>
  moneyPageMapper.toView(financesOf({ transactions: ledger }), board, filterId);

describe("moneyPageMapper", () => {
  it("mostra o mês em reais inteiros e o saldo com centavos (BR-F05)", () => {
    const finances = financesOf({
      incomeInCents: 620000,
      expenseInCents: 165000,
      savedInCents: 60000,
      accountBalanceInCents: 420000,
    });

    expect(moneyPageMapper.toView(finances, board, null).summary).toEqual({
      incomeText: "R$ 6.200",
      expenseText: "R$ 1.650",
      savedText: "R$ 600",
      accountBalanceText: "R$ 4.200,00",
    });
  });

  it("agrupa os lançamentos por dia, na ordem recebida (BR-F09)", () => {
    const { dayGroups } = viewOf();

    expect(dayGroups.map((group) => group.dayText)).toEqual(["Hoje", "Ontem", "ter, 10 nov"]);
    expect(dayGroups[1]?.rows.map((row) => row.id)).toEqual(["pay", "food"]);
  });

  it("mostra a categoria e o sinal de cada tipo", () => {
    const rows = viewOf().dayGroups.flatMap((group) => group.rows);

    expect(rows.map((row) => [row.categoryName, row.signedAmountText])).toEqual([
      ["Aporte em meta", "− R$ 300,00"],
      ["Receita", "+ R$ 141,60"],
      ["Mercado", "− R$ 20,00"],
      ["Moradia", "− R$ 10,00"],
    ]);
  });

  it("com um envelope escolhido, lista só os lançamentos dele", () => {
    const view = viewOf("housing");

    expect(view.envelopeFilter).toEqual({ id: "housing", name: "Moradia" });
    expect(view.dayGroups.flatMap((group) => group.rows).map((row) => row.id)).toEqual(["old"]);
  });
});
