import { describe, expect, it } from "vitest";
import type { HistoryCycles } from "@/controllers/cycle.controller";
import { newCycleReviewSchema } from "@/schemas/cycle-review.schema";
import { cyclesView } from "./cycle-history";

const today = "2026-11-25";

const viewOf = (cycles: Partial<HistoryCycles>) =>
  cyclesView(
    { results: [], summary: null, reviews: [], weeklyPlanInCents: 35000, ...cycles },
    today,
  );

describe("cyclesView: lista de ciclos (BR-H03)", () => {
  const current: HistoryCycles["results"][number] = {
    cycle: { start: "2026-11-22", end: "2026-11-28", label: "22 a 28 nov" },
    isCurrent: true,
    plannedCount: 9,
    doneCount: 3,
    spentInCents: 30000,
    spentRatio: 300 / 350,
    spentTone: "near",
  };

  it("mostra as concluídas, o gasto do dia a dia e o tom", () => {
    expect(viewOf({ results: [current] }).rows).toEqual([
      {
        cycleStart: "2026-11-22",
        title: "Ciclo 22 a 28 nov",
        isCurrent: true,
        doneText: "3/9",
        doneRatio: 1 / 3,
        isAllDone: false,
        spentText: "R$ 300",
        spentRatio: 300 / 350,
        spentTone: "near",
      },
    ]);
  });

  it("marca o ciclo em que tudo foi concluído", () => {
    const { rows } = viewOf({ results: [{ ...current, doneCount: 9 }] });

    expect(rows[0]).toMatchObject({ doneText: "9/9", isAllDone: true });
  });

  it("diz o plano semanal do dia a dia", () => {
    expect(viewOf({}).weeklyPlanText).toBe("Plano do dia a dia: R$ 350 por semana, fora moradia.");
  });
});

describe("cyclesView: frases (BR-H04)", () => {
  const summary = {
    closedCount: 3,
    doneRatio: 0.75,
    bestThroughput: 6,
    lowerSpendingWhenAllDone: null,
  };

  it("sem o que concluir, não há frases", () => {
    expect(viewOf({}).insights).toEqual([]);
  });

  it("diz quanto do planejado foi concluído e o melhor ciclo", () => {
    expect(viewOf({ summary }).insights).toEqual([
      {
        tone: "steel",
        title: "Você concluiu 75% do que planejou",
        text: "Nos últimos 3 ciclos. Seu melhor ciclo fechou 6 tarefas; planejar bem mais que isso costuma não fechar.",
      },
    ]);
  });

  it("mostra que a semana organizada gasta menos, quando é o caso", () => {
    const { insights } = viewOf({
      summary: {
        ...summary,
        lowerSpendingWhenAllDone: { allDoneCount: 1, differenceInCents: 15000 },
      },
    });

    expect(insights[1]).toEqual({
      tone: "pos",
      title: "Semana organizada, gasto menor",
      text: "Nos 1 ciclos em que você fechou tudo, o gasto do dia a dia foi em média R$ 150 menor.",
    });
  });
});

describe("cyclesView: revisões (BR-H06)", () => {
  it("diz o ciclo e o dia em que cada uma foi salva", () => {
    const review = newCycleReviewSchema.parse({
      cycleStart: "2026-11-15",
      worked: "Planejei",
      hindered: "",
      changeNext: "",
      savedOn: "2026-11-21",
    });

    expect(viewOf({ reviews: [{ review, cycleLabel: "15 a 21 nov" }] }).reviews).toEqual([
      {
        cycleStart: "2026-11-15",
        title: "Revisão do ciclo 15 a 21 nov · sáb, 21 nov",
        worked: "Planejei",
        hindered: "—",
        changeNext: "—",
      },
    ]);
  });
});
