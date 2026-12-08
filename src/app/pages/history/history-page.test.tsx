import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { type CycleReview, newCycleReviewSchema } from "@/schemas/cycle-review.schema";
import { newTransactionSchema, type Transaction } from "@/schemas/transaction.schema";
import { freezeDay } from "@/tests/freeze-day";
import { seedReviews, seedTransactions } from "@/tests/records";
import { renderWithQuery } from "@/tests/render-with-query";
import { HistoryPage } from "./history-page";

afterEach(cleanup);

const today = "2026-11-25";

async function renderPage({
  transactions = [] as Transaction[],
  reviews = [] as CycleReview[],
} = {}) {
  freezeDay(today);
  await seedTransactions(transactions);
  await seedReviews(reviews);
  renderWithQuery(<HistoryPage />);
}

function transaction(
  id: string,
  kind: "income" | "expense" | "saving",
  reais: number,
  date: string,
) {
  return newTransactionSchema.parse({
    id,
    kind,
    amountInCents: reais * 100,
    date,
    description: kind === "income" ? "Salário" : "Movimento",
    envelopeId: kind === "expense" ? "groceries" : null,
  });
}

describe("HistoryPage", () => {
  it("sem movimento, a visão Meses avisa que ainda não há nada", async () => {
    await renderPage();

    expect(await screen.findByText("Ainda não há movimento")).not.toBeNull();
  });

  it("mostra a tabela dos meses com a taxa de guardado e a nota do mês parcial", async () => {
    await renderPage({
      transactions: [
        transaction("a", "income", 6200, "2026-11-05"),
        transaction("b", "saving", 1550, "2026-11-12"),
      ],
    });

    expect(await screen.findByText("R$ 6.200")).not.toBeNull();
    expect(screen.getByText("25%")).not.toBeNull();
    expect(screen.getByText("* Novembro até o dia 25.")).not.toBeNull();
  });

  it("na visão Ciclos mostra o ciclo de hoje e as revisões salvas", async () => {
    const review = newCycleReviewSchema.parse({
      cycleStart: "2026-11-22",
      worked: "Planejei na segunda",
      hindered: "",
      changeNext: "",
      savedOn: today,
    });
    await renderPage({ reviews: [review] });
    fireEvent.click(await screen.findByRole("tab", { name: "Ciclos" }));

    expect(screen.getByText("Ciclo 22 a 28 nov")).not.toBeNull();
    expect(screen.getByText("em andamento")).not.toBeNull();
    expect(screen.getByText("Revisão do ciclo 22 a 28 nov · hoje")).not.toBeNull();
    expect(screen.getByText("Planejei na segunda")).not.toBeNull();
  });

  it("na visão Cronologia lista os lançamentos por dia, com o valor", async () => {
    await renderPage({ transactions: [transaction("a", "expense", 38.4, "2026-11-24")] });
    fireEvent.click(await screen.findByRole("tab", { name: "Cronologia" }));

    expect(screen.getByText("Ontem")).not.toBeNull();
    expect(screen.getByText("− R$ 38,40")).not.toBeNull();
  });
});
