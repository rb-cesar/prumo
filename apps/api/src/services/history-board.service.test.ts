import type { CycleReview } from "@prumo/shared/schemas/cycle.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import { describe, expect, it } from "vitest";
import { expense, groceries, housing, income, leisure, saving } from "../tests/finances.ts";
import { task } from "../tests/tasks.ts";
import { CycleService } from "./cycle.service.ts";
import { CycleResultsService } from "./cycle-results.service.ts";
import { CycleTallyService } from "./cycle-tally.service.ts";
import { HistoryBoardService, type HistoryRecords } from "./history-board.service.ts";
import { HistoryEventsService } from "./history-events.service.ts";
import { LedgerService } from "./ledger.service.ts";
import { MonthResultsService } from "./month-results.service.ts";
import { WeeklyPlanService } from "./weekly-plan.service.ts";

const today = "2026-11-25";
const ledgerService = new LedgerService();
const cycleService = new CycleService();
const weeklyPlanService = new WeeklyPlanService(ledgerService, cycleService);
const service = new HistoryBoardService(
  new MonthResultsService(ledgerService),
  new CycleResultsService(cycleService, new CycleTallyService(), weeklyPlanService),
  new HistoryEventsService(),
  weeklyPlanService,
  cycleService,
);

// Plano semanal: (1.100 + 400) ÷ 30 × 7 = R$ 350.
const boardOf = (given: Partial<HistoryRecords> = {}, day = today, limit = 30) =>
  service.boardOf(
    {
      tasks: [],
      closings: [],
      reviews: [],
      transactions: [],
      envelopes: [housing, groceries, leisure],
      ...given,
    },
    day,
    limit,
  );

const tasksOf = (cycleStart: string, doneCount: number, plannedCount: number) =>
  Array.from({ length: plannedCount }, (_, index) =>
    task({
      cycleStart,
      ...(index < doneCount ? { stage: "done", doneDate: cycleStart } : {}),
    }),
  );

describe("meses", () => {
  it("sem lançamentos, não há meses", () => {
    expect(boardOf().months).toEqual({ results: [], saving: null, overrun: null });
  });

  it("soma o que entrou, saiu e foi guardado (BR-H01)", () => {
    const { results } = boardOf({
      transactions: [
        income("Salário", 700000, "2026-10-05"),
        expense("Gasto", "groceries", 514000, "2026-10-10"),
        saving("Aporte", 50000, "2026-10-12"),
      ],
    }).months;

    expect(results[0]).toEqual({
      month: "2026-10",
      isPartial: false,
      incomeInCents: 700000,
      expenseInCents: 514000,
      savedInCents: 50000,
    });
    expect(results[1]).toMatchObject({ month: "2026-11", isPartial: true, incomeInCents: 0 });
  });

  it("mostra no máximo 6 meses, atravessando a virada do ano", () => {
    const { results } = boardOf(
      { transactions: [income("Salário", 100, "2026-03-05")] },
      "2027-02-10",
    ).months;

    expect(results.map((result) => result.month)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
  });

  const closedMonths: Transaction[] = [
    income("Salário", 690000, "2026-08-05"),
    saving("Aporte", 60000, "2026-08-10"),
    income("Salário", 620000, "2026-09-05"),
    saving("Aporte", 100000, "2026-09-10"),
    income("Salário", 700000, "2026-10-05"),
    saving("Aporte", 50000, "2026-10-10"),
  ];

  it("diz quanto se guarda em média e o pior mês (BR-H02)", () => {
    const summary = boardOf({ transactions: closedMonths }).months.saving;

    expect(summary).toMatchObject({ closedCount: 3, worstMonth: "2026-10" });
    expect(Math.round((summary?.averageRatio ?? 0) * 100)).toBe(11);
  });

  it("aponta o envelope do dia a dia que estourou em 3 meses, nunca o fixo (BR-H02)", () => {
    const months = ["2026-08-12", "2026-09-12", "2026-10-12"];
    const { overrun } = boardOf({
      transactions: [
        ...months.map((day) => expense("Gasto", "leisure", 45000, day)),
        ...months.map((day) => expense("Gasto", "housing", 300000, day)),
      ],
    }).months;

    expect(overrun).toMatchObject({ envelope: { id: "leisure" }, monthsOver: 3 });
  });
});

describe("ciclos", () => {
  it("o atual vem com as concluídas e o gasto do dia a dia (BR-H03)", () => {
    const { results, weeklyPlanInCents } = boardOf({
      tasks: tasksOf("2026-11-22", 3, 9),
      transactions: [
        expense("Gasto", "groceries", 20000, "2026-11-22"),
        expense("Gasto", "leisure", 10000, "2026-11-28"),
        expense("Gasto", "housing", 90000, "2026-11-22"),
        expense("Gasto", "groceries", 40000, "2026-11-29"),
      ],
    }).cycles;

    expect(results).toMatchObject([
      {
        cycle: { label: "22 a 28 nov" },
        isCurrent: true,
        doneCount: 3,
        plannedCount: 9,
        spentInCents: 30000,
        spentTone: "near",
      },
    ]);
    expect(weeklyPlanInCents).toBe(35000);
  });

  it("os fechados vêm do mais novo ao mais antigo, com o total do fechamento (BR-H08)", () => {
    const { results, summary } = boardOf({
      tasks: tasksOf("2026-11-15", 5, 5),
      closings: [
        { cycleStart: "2026-11-08", plannedCount: 6 },
        { cycleStart: "2026-11-15", plannedCount: 8 },
      ],
    }).cycles;

    expect(results.slice(1)).toMatchObject([
      { cycle: { label: "15 a 21 nov" }, doneCount: 5, plannedCount: 8 },
      { cycle: { label: "8 a 14 nov" }, doneCount: 0, plannedCount: 6 },
    ]);
    expect(summary).toBeNull();
  });

  it("com 3 fechados, resume o concluído e o gasto de quem fechou tudo (BR-H04)", () => {
    const { summary } = boardOf({
      tasks: [
        ...tasksOf("2026-11-01", 5, 5),
        ...tasksOf("2026-11-08", 3, 5),
        ...tasksOf("2026-11-15", 4, 5),
      ],
      closings: ["2026-11-01", "2026-11-08", "2026-11-15"].map((cycleStart) => ({
        cycleStart,
        plannedCount: 5,
      })),
      transactions: [
        expense("Gasto", "groceries", 20000, "2026-11-01"),
        expense("Gasto", "groceries", 40000, "2026-11-08"),
        expense("Gasto", "groceries", 30000, "2026-11-15"),
      ],
    }).cycles;

    expect(summary).toEqual({
      closedCount: 3,
      doneRatio: 0.8,
      bestThroughput: 5,
      lowerSpendingWhenAllDone: { allDoneCount: 1, differenceInCents: 15000 },
    });
  });

  it("as revisões vêm da mais nova à mais antiga, com o ciclo de cada uma (BR-H06)", () => {
    const reviewOf = (cycleStart: string): CycleReview => ({
      cycleStart,
      worked: "Planejei",
      hindered: "—",
      changeNext: "—",
      savedOn: today,
    });
    const { reviews } = boardOf({
      reviews: [reviewOf("2026-11-15"), reviewOf("2026-11-22")],
    }).cycles;

    expect(reviews.map((review) => review.cycleLabel)).toEqual(["22 a 28 nov", "15 a 21 nov"]);
  });
});

describe("linha do tempo (BR-H05)", () => {
  const done = (id: string, doneDate: string) => task({ id, stage: "done", doneDate });

  it("mistura lançamentos e tarefas concluídas, sem repetir a tarefa que lançou", () => {
    const { events } = boardOf({
      transactions: [
        saving("Aporte", 30000, "2026-11-06"),
        { ...expense("Gasto", "groceries", 6200, "2026-11-23"), taskId: "medicine" },
      ],
      tasks: [done("medicine", "2026-11-23"), done("report", today), task()],
    }).timeline;

    expect(events.map((event) => [event.source, event.date])).toEqual([
      ["task", today],
      ["transaction", "2026-11-23"],
      ["transaction", "2026-11-06"],
    ]);
  });

  it("corta no limite pedido e avisa que há mais", () => {
    const transactions = [
      income("Salário", 100, "2026-11-01"),
      income("Salário", 100, "2026-11-02"),
    ];

    expect(boardOf({ transactions }, today, 1).timeline).toMatchObject({ hasMore: true });
    expect(boardOf({ transactions }, today, 2).timeline.hasMore).toBe(false);
  });
});
