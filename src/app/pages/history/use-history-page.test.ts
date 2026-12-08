import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { type CycleReview, newCycleReviewSchema } from "@/schemas/cycle-review.schema";
import { newTaskSchema, type Task } from "@/schemas/task.schema";
import { newTransactionSchema, type Transaction } from "@/schemas/transaction.schema";
import { freezeDay } from "@/tests/freeze-day";
import { seedReviews, seedTasks, seedTransactions } from "@/tests/records";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { testAppDatabase } from "@/tests/test-app-database";
import { useHistoryPage } from "./use-history-page";

const today = "2026-11-25";
/** Os domingos em que o ciclo de hoje e o anterior começam. */
const currentCycleStart = "2026-11-22";
const lastWeekStart = "2026-11-15";

type Seed = { tasks?: Task[]; reviews?: CycleReview[]; transactions?: Transaction[] };

async function renderPageHook(seed: Seed = {}) {
  freezeDay(today);
  await seedTasks(seed.tasks ?? []);
  await seedReviews(seed.reviews ?? []);
  await seedTransactions(seed.transactions ?? []);
  return renderHookWithQuery(() => useHistoryPage());
}

function groceriesSpending(id: string, date: string) {
  return newTransactionSchema.parse({
    id,
    kind: "expense",
    amountInCents: 5000,
    date,
    description: "Mercado",
    envelopeId: "groceries",
  });
}

describe("useHistoryPage: os três estados", () => {
  it("começa carregando e depois abre na visão Meses", async () => {
    const { result } = await renderPageHook();

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toMatchObject({ tab: "months" });
  });

  it("mostra o erro quando os dados não carregam", async () => {
    const failing = vi
      .spyOn(testAppDatabase, "queryAll")
      .mockRejectedValue(new Error("banco indisponível"));
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("error"));
    failing.mockRestore();
  });

  it("histórico vazio: sem meses, só o ciclo de hoje, sem cronologia", async () => {
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      months: { rows: [], insights: [] },
      cycles: { rows: [{ isCurrent: true, doneText: "0/0" }], reviews: [] },
      timeline: { groups: [], hasMore: false },
    });
  });
});

describe("useHistoryPage: o que mostra", () => {
  it("anota o fechamento do ciclo que acabou e o mostra na lista de ciclos", async () => {
    const tasks = [
      newTaskSchema.parse({
        id: "a",
        title: "A",
        cycleStart: lastWeekStart,
        stage: "done",
        doneDate: "2026-11-19",
      }),
      newTaskSchema.parse({ id: "b", title: "B", cycleStart: lastWeekStart }),
    ];

    const { result } = await renderPageHook({ tasks });

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      cycles: {
        rows: [
          { isCurrent: true },
          { title: "Ciclo 15 a 21 nov", doneText: "1/2", isCurrent: false },
        ],
      },
    });
  });

  it("junta os meses, as revisões e a cronologia", async () => {
    const review = newCycleReviewSchema.parse({
      cycleStart: currentCycleStart,
      worked: "Planejei",
      hindered: "",
      changeNext: "",
      savedOn: today,
    });
    const { result } = await renderPageHook({
      reviews: [review],
      transactions: [groceriesSpending("tx-1", "2026-11-20")],
    });

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      months: {
        rows: [{ label: "nov", expenseText: "R$ 50" }],
        partialNote: "* Novembro até o dia 25.",
      },
      cycles: { reviews: [{ title: "Revisão do ciclo 22 a 28 nov · hoje" }] },
      timeline: { groups: [{ dayText: "sex, 20 nov" }] },
    });
  });
});

describe("useHistoryPage: controles", () => {
  it("troca a visão", async () => {
    const { result } = await renderPageHook();
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.selectTab("timeline"));

    expect(result.current.state).toMatchObject({ tab: "timeline" });
  });

  it("a cronologia mostra 30 eventos e o Ver mais traz mais 30", async () => {
    const manySpendings = Array.from({ length: 45 }, (_, index) =>
      groceriesSpending(`tx-${index}`, "2026-11-20"),
    );
    const { result } = await renderPageHook({ transactions: manySpendings });
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    const shown = () => ({
      count: result.current.view?.timeline.groups.flatMap((group) => group.rows).length,
      hasMore: result.current.view?.timeline.hasMore,
    });

    expect(shown()).toEqual({ count: 30, hasMore: true });

    act(() => result.current.controls.showMoreTimeline());

    expect(shown()).toEqual({ count: 45, hasMore: false });
  });
});
