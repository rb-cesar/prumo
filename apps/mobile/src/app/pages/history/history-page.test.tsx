import type { HistoryResponse } from "@prumo/shared/schemas/history.schema";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { transaction } from "@/tests/finances";
import { historyOf } from "@/tests/history";
import { renderWithQuery } from "@/tests/render-with-query";
import { HistoryPage } from "./history-page";

afterEach(cleanup);

function renderPage(history: Partial<HistoryResponse> = {}) {
  fakeApi.answer("GET /history", 200, historyOf({ today: "2026-11-25", ...history }));
  renderWithQuery(<HistoryPage />);
}

describe("HistoryPage", () => {
  it("sem movimento, a visão Meses avisa que ainda não há nada", async () => {
    renderPage();

    expect(await screen.findByText("Ainda não há movimento")).not.toBeNull();
  });

  it("mostra a tabela dos meses com a taxa de guardado e a nota do mês parcial", async () => {
    const november = {
      month: "2026-11",
      isPartial: true,
      incomeInCents: 620000,
      expenseInCents: 0,
      savedInCents: 155000,
    };
    renderPage({ months: { results: [november], saving: null, overrun: null } });

    expect(await screen.findByText("R$ 6.200")).not.toBeNull();
    expect(screen.getByText("25%")).not.toBeNull();
    expect(screen.getByText("* Novembro até o dia 25.")).not.toBeNull();
  });

  it("na visão Ciclos mostra o ciclo de hoje e as revisões salvas", async () => {
    const current = {
      cycle: { start: "2026-11-22", end: "2026-11-28", label: "22 a 28 nov" },
      isCurrent: true,
      plannedCount: 0,
      doneCount: 0,
      spentInCents: 0,
      spentRatio: 0,
      spentTone: "ok" as const,
    };
    const review = {
      cycleStart: "2026-11-22",
      cycleLabel: "22 a 28 nov",
      worked: "Planejei na segunda",
      hindered: "—",
      changeNext: "—",
      savedOn: "2026-11-25",
    };
    renderPage({
      cycles: { results: [current], summary: null, reviews: [review], weeklyPlanInCents: 66500 },
    });

    fireEvent.click(await screen.findByRole("tab", { name: "Ciclos" }));

    expect(screen.getByText("Ciclo 22 a 28 nov")).not.toBeNull();
    expect(screen.getByText("em andamento")).not.toBeNull();
    expect(screen.getByText("Revisão do ciclo 22 a 28 nov · hoje")).not.toBeNull();
    expect(screen.getByText("Planejei na segunda")).not.toBeNull();
  });

  it("na visão Cronologia lista os lançamentos por dia, com o valor", async () => {
    const spending = transaction({ amountInCents: 3840, date: "2026-11-24" });
    const events = [{ source: "transaction" as const, date: spending.date, transaction: spending }];
    renderPage({ timeline: { events, hasMore: false, envelopes: [] } });

    fireEvent.click(await screen.findByRole("tab", { name: "Cronologia" }));

    expect(screen.getByText("Ontem")).not.toBeNull();
    expect(screen.getByText("− R$ 38,40")).not.toBeNull();
  });
});
