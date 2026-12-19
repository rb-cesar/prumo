import { describe, expect, it } from "vitest";
import { newCycleReviewSchema } from "../schemas/cycle-review.schema";
import { envelopeSchema } from "../schemas/envelope.schema";
import { newTaskSchema, type Task } from "../schemas/task.schema";
import { newTransactionSchema } from "../schemas/transaction.schema";
import { type Cycle, CycleService } from "./cycle.service";
import { HistoryBoardService, type HistoryRecords } from "./history-board.service";

const today = "2026-11-25";
const service = new HistoryBoardService();
const weekOf = (daysBack: number) => new CycleService().containing(`2026-11-${25 - daysBack}`);
const currentCycle = weekOf(0);
const week1 = weekOf(14);
const week2 = weekOf(7);

function envelope(id: string, name: string, budgetInReais: number, isFixed = false) {
  return envelopeSchema.parse({ id, name, budgetInCents: budgetInReais * 100, isFixed });
}
// Plano semanal: (1.100 + 400) ÷ 30 × 7 = R$ 350.
const envelopes = [
  envelope("housing", "Moradia", 2200, true),
  envelope("leisure", "Lazer", 400),
  envelope("groceries", "Mercado", 1100),
];

let nextId = 0;
function income(date: string, reais: number) {
  return newTransactionSchema.parse({
    id: `tx-${nextId++}`,
    kind: "income",
    amountInCents: reais * 100,
    date,
    description: "Salário",
  });
}
function expense(date: string, reais: number, envelopeId = "groceries", taskId?: string) {
  return newTransactionSchema.parse({
    id: `tx-${nextId++}`,
    kind: "expense",
    amountInCents: reais * 100,
    date,
    description: "Gasto",
    envelopeId,
    ...(taskId === undefined ? {} : { taskId }),
  });
}
function saving(date: string, reais: number) {
  return newTransactionSchema.parse({
    id: `tx-${nextId++}`,
    kind: "saving",
    amountInCents: reais * 100,
    date,
    description: "Aporte",
  });
}
function tasksOf(cycle: Cycle, doneCount: number, plannedCount: number): Task[] {
  return Array.from({ length: plannedCount }, (_, index) =>
    newTaskSchema.parse({
      id: `task-${nextId++}`,
      title: "Tarefa",
      cycleStart: cycle.start,
      ...(index < doneCount ? { stage: "done", doneDate: cycle.start } : {}),
    }),
  );
}
function doneTask(id: string, doneOn: string) {
  return newTaskSchema.parse({ id, title: id, stage: "done", doneDate: doneOn });
}

const records = (given: Partial<HistoryRecords> = {}): HistoryRecords => ({
  tasks: [],
  closings: [],
  reviews: [],
  transactions: [],
  envelopes,
  ...given,
});
const monthsOf = (transactions: HistoryRecords["transactions"], day = today) =>
  service.monthsOf({ transactions, envelopes }, day);
const cyclesOf = (given: Partial<HistoryRecords>) => service.cyclesOf(records(given), today);

describe("HistoryBoardService: meses (BR-H01)", () => {
  it("sem lançamentos, não há meses", () => {
    expect(monthsOf([])).toEqual({ results: [], saving: null, overrun: null });
  });

  it("soma o que entrou, saiu e foi guardado em cada mês", () => {
    const [october, november] = monthsOf([
      income("2026-10-05", 7000),
      expense("2026-10-10", 5140),
      saving("2026-10-12", 500),
      income("2026-11-05", 6200),
    ]).results;

    expect(october).toEqual({
      month: "2026-10",
      isPartial: false,
      incomeInCents: 700000,
      expenseInCents: 514000,
      savedInCents: 50000,
    });
    expect(november).toMatchObject({ month: "2026-11", isPartial: true });
  });

  it("começa no primeiro mês com lançamento e mostra no máximo os últimos 6", () => {
    const { results } = monthsOf([income("2026-03-05", 100), income("2026-11-05", 100)]);

    expect(results.map((result) => result.month)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
  });

  it("mostra com zeros o mês do meio que não teve lançamento", () => {
    const { results } = monthsOf([income("2026-09-05", 100), income("2026-11-05", 100)]);

    expect(results[1]).toMatchObject({ month: "2026-10", incomeInCents: 0 });
  });

  it("atravessa a virada do ano", () => {
    const { results } = monthsOf([income("2026-11-05", 100)], "2027-02-10");

    expect(results.map((result) => result.month)).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
  });
});

describe("HistoryBoardService: o que os meses dizem (BR-H02)", () => {
  const closedMonths = [
    income("2026-08-05", 6900),
    saving("2026-08-10", 600),
    income("2026-09-05", 6200),
    saving("2026-09-10", 1000),
    income("2026-10-05", 7000),
    saving("2026-10-10", 500),
  ];

  it("só conclui algo com pelo menos 2 meses fechados com entrada", () => {
    expect(monthsOf([income("2026-10-05", 7000), income("2026-11-05", 6200)]).saving).toBeNull();
  });

  it("diz quanto da renda se guarda em média e qual foi o pior mês", () => {
    const { saving: summary } = monthsOf(closedMonths);

    expect(summary).toMatchObject({ closedCount: 3, worstMonth: "2026-10" });
    expect(Math.round((summary?.averageRatio ?? 0) * 100)).toBe(11);
  });

  it("aponta o envelope do dia a dia que passou do limite em 3 ou mais meses", () => {
    const { overrun } = monthsOf([
      ...closedMonths,
      expense("2026-08-12", 450, "leisure"),
      expense("2026-09-12", 520, "leisure"),
      expense("2026-10-12", 610, "leisure"),
      expense("2026-10-13", 500, "groceries"),
    ]);

    expect(overrun).toMatchObject({ envelope: { id: "leisure" }, monthsOver: 3 });
  });

  it("não aponta envelope que estourou em menos de 3 meses nem envelope fixo", () => {
    const { overrun } = monthsOf([
      ...closedMonths,
      expense("2026-08-12", 450, "leisure"),
      expense("2026-09-12", 520, "leisure"),
      expense("2026-08-01", 3000, "housing"),
      expense("2026-09-01", 3000, "housing"),
      expense("2026-10-01", 3000, "housing"),
    ]);

    expect(overrun).toBeNull();
  });
});

describe("HistoryBoardService: ciclos (BR-H03)", () => {
  it("traz o ciclo de hoje com as concluídas, o gasto do dia a dia e o tom", () => {
    const { results, weeklyPlanInCents } = cyclesOf({
      tasks: tasksOf(currentCycle, 3, 9),
      transactions: [
        expense(currentCycle.start, 200),
        expense(currentCycle.start, 100, "leisure"),
        expense(currentCycle.start, 900, "housing"),
      ],
    });

    expect(results).toMatchObject([
      {
        isCurrent: true,
        doneCount: 3,
        plannedCount: 9,
        spentInCents: 30000,
        spentRatio: 300 / 350,
        spentTone: "near",
      },
    ]);
    expect(weeklyPlanInCents).toBe(35000);
  });

  it("lista os fechados do mais novo para o mais antigo, com o planejado do fechamento", () => {
    const { results } = cyclesOf({
      tasks: [...tasksOf(week1, 6, 6), ...tasksOf(week2, 5, 5)],
      closings: [
        { cycleStart: week1.start, plannedCount: 6 },
        { cycleStart: week2.start, plannedCount: 8 },
      ],
    });

    expect(results.slice(1)).toMatchObject([
      { cycle: { label: "15 a 21 nov" }, doneCount: 5, plannedCount: 8 },
      { cycle: { label: "8 a 14 nov" }, doneCount: 6, plannedCount: 6 },
    ]);
  });

  it("não mostra ciclo fechado com fechamento desconhecido ou sem tarefas planejadas", () => {
    const { results } = cyclesOf({
      closings: [
        { cycleStart: week1.start, plannedCount: null },
        { cycleStart: week2.start, plannedCount: 0 },
      ],
    });

    expect(results).toHaveLength(1);
  });

  it("o gasto de um ciclo conta os gastos dos dias dele, de domingo a sábado", () => {
    const { results } = cyclesOf({
      transactions: [
        expense("2026-11-21", 100),
        expense("2026-11-28", 20),
        expense("2026-11-29", 400),
      ],
    });

    expect(results[0]?.spentInCents).toBe(2000);
  });
});

describe("HistoryBoardService: o que os ciclos dizem (BR-H04)", () => {
  const cycles = [weekOf(21), weekOf(14), weekOf(7)] as [Cycle, Cycle, Cycle];
  const [first, second, third] = cycles;
  const fiveEach = cycles.map((cycle) => ({ cycleStart: cycle.start, plannedCount: 5 }));
  const someDone = () => [
    ...tasksOf(first, 5, 5),
    ...tasksOf(second, 3, 5),
    ...tasksOf(third, 4, 5),
  ];

  it("só conclui algo com pelo menos 3 ciclos fechados", () => {
    const { summary } = cyclesOf({
      tasks: [...tasksOf(week1, 6, 6), ...tasksOf(week2, 5, 5)],
      closings: [
        { cycleStart: week1.start, plannedCount: 6 },
        { cycleStart: week2.start, plannedCount: 5 },
      ],
    });

    expect(summary).toBeNull();
  });

  it("diz quanto do planejado foi concluído e o melhor ciclo", () => {
    const { summary } = cyclesOf({
      tasks: [...tasksOf(first, 6, 6), ...tasksOf(second, 6, 8), ...tasksOf(third, 3, 6)],
      closings: [
        { cycleStart: first.start, plannedCount: 6 },
        { cycleStart: second.start, plannedCount: 8 },
        { cycleStart: third.start, plannedCount: 6 },
      ],
    });

    expect(summary).toMatchObject({ closedCount: 3, doneRatio: 0.75, bestThroughput: 6 });
  });

  it("mostra que a semana organizada gasta menos, quando é o caso", () => {
    const { summary } = cyclesOf({
      tasks: someDone(),
      closings: fiveEach,
      transactions: [
        expense(first.start, 200),
        expense(second.start, 400),
        expense(third.start, 300),
      ],
    });

    expect(summary?.lowerSpendingWhenAllDone).toEqual({
      allDoneCount: 1,
      differenceInCents: 15000,
    });
  });

  it("não diz isso se quem fechou tudo gastou mais", () => {
    const { summary } = cyclesOf({
      tasks: someDone(),
      closings: fiveEach,
      transactions: [
        expense(first.start, 500),
        expense(second.start, 100),
        expense(third.start, 100),
      ],
    });

    expect(summary?.lowerSpendingWhenAllDone).toBeNull();
  });
});

describe("HistoryBoardService: revisões (BR-H06)", () => {
  it("lista da mais nova para a mais antiga, com o ciclo de cada uma", () => {
    const reviewOf = (cycle: Cycle) =>
      newCycleReviewSchema.parse({
        cycleStart: cycle.start,
        worked: "Planejei",
        hindered: "",
        changeNext: "",
        savedOn: today,
      });

    const { reviews } = cyclesOf({ reviews: [reviewOf(week2), reviewOf(currentCycle)] });

    expect(reviews.map((entry) => entry.cycleLabel)).toEqual(["22 a 28 nov", "15 a 21 nov"]);
  });
});

describe("HistoryBoardService: cronologia (BR-H05)", () => {
  const bakery = expense("2026-11-24", 23);
  const oldSaving = saving("2026-11-06", 300);

  const timelineOf = (
    transactions: HistoryRecords["transactions"],
    tasks: Task[] = [],
    limit = 10,
  ) => service.timelineOf({ transactions, tasks, envelopes }, limit);

  it("mistura lançamentos e tarefas concluídas, do mais novo para o mais antigo", () => {
    const { events } = timelineOf([oldSaving, bakery], [doneTask("report", today)]);

    expect(events.map((event) => [event.source, event.date])).toEqual([
      ["task", today],
      ["transaction", "2026-11-24"],
      ["transaction", "2026-11-06"],
    ]);
  });

  it("a tarefa que gerou um lançamento aparece só pelo lançamento", () => {
    const fromTask = expense("2026-11-23", 62, "groceries", "medicine");

    const { events } = timelineOf([fromTask], [doneTask("medicine", "2026-11-23")]);

    expect(events.map((event) => event.source)).toEqual(["transaction"]);
  });

  it("ignora tarefa que não está concluída", () => {
    const open = newTaskSchema.parse({ id: "open", title: "Aberta" });

    expect(timelineOf([], [open])).toMatchObject({ events: [], hasMore: false });
  });

  it("devolve só os eventos mais recentes pedidos e diz que há mais", () => {
    const { events, hasMore } = timelineOf([oldSaving, bakery, income("2026-11-24", 800)], [], 2);

    expect(events.map((event) => event.date)).toEqual(["2026-11-24", "2026-11-24"]);
    expect(hasMore).toBe(true);
  });
});
