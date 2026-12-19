import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { GoalSummary } from "@/controllers/goal.controller";
import type { Goal } from "@/schemas/goal.schema";
import { freezeDay, today } from "@/tests/freeze-day";
import { dentist as dentistGoal, trip } from "@/tests/goals";
import { seedGoals } from "@/tests/records";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { testAppDatabase } from "@/tests/test-app-database";
import { goalsPageView, paceText, useGoalsPage } from "./use-goals-page";

const dentist: Goal = { ...dentistGoal, dueDate: "2026-12-20" };

async function renderPageHook(goals: Goal[] = []) {
  freezeDay();
  await seedGoals(goals);
  return renderHookWithQuery(() => useGoalsPage());
}

describe("useGoalsPage: os três estados", () => {
  it("começa carregando e depois mostra as metas da aba de curto prazo", async () => {
    const { result } = await renderPageHook([trip, dentist]);

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      horizon: "short",
      cards: [{ id: "dentist", savedText: "R$ 0,00 de R$ 800,00" }],
    });
  });

  it("mostra o erro quando os dados não carregam", async () => {
    const failing = vi
      .spyOn(testAppDatabase, "queryAll")
      .mockRejectedValue(new Error("banco indisponível"));
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("error"));
    failing.mockRestore();
  });

  it("sem metas, mostra a aba de curto prazo vazia, sem erro", async () => {
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ horizon: "short", cards: [] });
  });

  it("troca de aba e mostra as metas de longo prazo", async () => {
    const { result } = await renderPageHook([trip, dentist]);
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.selectHorizon("long"));

    await waitFor(() =>
      expect(result.current.view).toMatchObject({ horizon: "long", cards: [{ id: "trip" }] }),
    );
  });
});

describe("goalsPageView: o cartão de cada meta", () => {
  const summary: GoalSummary = {
    goal: {
      ...dentist,
      id: "trip",
      title: "Meta trip",
      targetInCents: 100000,
      dueDate: "2026-12-13",
    },
    savedInCents: 30000,
    remainingInCents: 70000,
    isCompleted: false,
    ratio: 0.3,
    daysLeft: 30,
    pace: { period: "week", amountInCents: 16400 },
  };
  const cardOf = (goal: GoalSummary) =>
    goalsPageView({ today, horizon: "short", goals: [goal] }).cards[0];

  it("mostra o guardado, a porcentagem e o ritmo necessário", () => {
    expect(cardOf(summary)).toEqual({
      id: "trip",
      title: "Meta trip",
      dueText: "até dom, 13 dez · faltam 30 dias",
      percentText: "30%",
      ratio: 0.3,
      isCompleted: false,
      savedText: "R$ 300,00 de R$ 1.000,00",
      paceText: "R$ 164 por semana",
    });
  });

  it("meta concluída fica a 100%, sem ritmo", () => {
    const done = { ...summary, savedInCents: 100000, ratio: 1, isCompleted: true, pace: null };

    expect(cardOf(done)).toMatchObject({ percentText: "100%", isCompleted: true, paceText: null });
  });
});

describe("paceText", () => {
  it("diz o valor em reais inteiros e o período", () => {
    expect(paceText({ period: "week", amountInCents: 7000 })).toBe("R$ 70 por semana");
    expect(paceText({ period: "month", amountInCents: 600000 })).toBe("R$ 6.000 por mês");
    expect(paceText(null)).toBeNull();
  });
});
