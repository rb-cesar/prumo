import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Goal } from "@/schemas/goal.schema";
import { newTaskSchema, type Task } from "@/schemas/task.schema";
import { newTransactionSchema, type Transaction } from "@/schemas/transaction.schema";
import { freezeDay, today } from "@/tests/freeze-day";
import {
  savedClosings,
  savedTasks,
  seedGoals,
  seedOpeningBalance,
  seedTasks,
  seedTransactions,
} from "@/tests/records";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { testAppDatabase } from "@/tests/test-app-database";
import { useTodayPage } from "./use-today-page";

/** O domingo em que o ciclo de hoje começa. */
const cycleStart = "2026-11-08";

type Seed = {
  tasks?: Task[];
  transactions?: Transaction[];
  openingBalanceInCents?: number;
  goals?: Goal[];
};

/** O banco de teste já vem com os envelopes do app. */
async function renderPageHook(seed: Seed = {}) {
  freezeDay();
  await seedTasks(seed.tasks ?? []);
  await seedGoals(seed.goals ?? []);
  await seedTransactions(seed.transactions ?? []);
  if (seed.openingBalanceInCents !== undefined) {
    await seedOpeningBalance(seed.openingBalanceInCents);
  }
  return renderHookWithQuery(() => useTodayPage());
}

const buyGroceries = newTransactionSchema.parse({
  id: "tx-1",
  kind: "expense",
  amountInCents: 10000,
  date: today,
  description: "Mercado",
  envelopeId: "groceries",
});
const saveForTrip = newTransactionSchema.parse({
  id: "tx-2",
  kind: "saving",
  amountInCents: 60000,
  date: today,
  description: "Aporte",
});

describe("useTodayPage: os três estados", () => {
  it("começa carregando e depois mostra o dia", async () => {
    const { result } = await renderPageHook();

    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ dateText: "13 de novembro" });
  });

  it("mostra o erro quando os dados não carregam", async () => {
    const failing = vi
      .spyOn(testAppDatabase, "queryAll")
      .mockRejectedValue(new Error("banco indisponível"));
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("error"));
    failing.mockRestore();
  });

  it("mostra o dia vazio, sem erro, quando não há tarefas nem lançamentos", async () => {
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      focusRows: [],
      upcomingRows: [],
      cycle: { summaryText: "0 de 0" },
    });
  });
});

describe("useTodayPage: o que mostra", () => {
  it("junta o pode gastar hoje, os números, a agenda e o ciclo", async () => {
    const dueToday = newTaskSchema.parse({
      id: "bill",
      title: "Pagar a internet",
      dueDate: today,
      cycleStart,
      money: { amountInCents: 11990, direction: "expense", envelopeId: null },
    });
    const dueSoon = newTaskSchema.parse({ id: "later", title: "Dentista", dueDate: "2026-11-15" });
    const { result } = await renderPageHook({
      tasks: [dueToday, dueSoon],
      transactions: [buyGroceries, saveForTrip],
      openingBalanceInCents: 420000,
    });

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      hero: { allowanceText: "R$ 152,77" },
      stats: {
        accountBalanceText: "R$ 3.500",
        dueSoonText: "R$ 120",
        savedText: "R$ 600",
      },
      focusRows: [{ title: "Pagar a internet" }],
      upcomingRows: [{ title: "Dentista", dayText: "dom, 15 nov" }],
      cycle: { cycleLabel: "8 a 14 nov", summaryText: "0 de 1" },
    });
  });

  it("mostra a meta em foco com o aporte que já foi feito", async () => {
    const trip: Goal = {
      id: "trip",
      title: "Viagem",
      targetInCents: 100000,
      initialSavedInCents: 0,
      dueDate: "2026-12-13",
    };
    const contribution = [
      newTransactionSchema.parse({
        id: "tx-9",
        kind: "saving",
        amountInCents: 40000,
        date: today,
        description: "Aporte: Viagem",
        goalId: "trip",
      }),
    ];

    const { result } = await renderPageHook({ transactions: contribution, goals: [trip] });

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({
      focusGoal: { status: "in-focus", title: "Viagem", percentText: "40%" },
    });
  });

  it("sem metas, a meta em foco avisa que não há nenhuma", async () => {
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ focusGoal: { status: "no-goals" } });
  });

  it("sem saldo inicial, não inventa saldo em conta", async () => {
    const { result } = await renderPageHook();

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ stats: { accountBalanceText: "—" } });
  });

  it("devolve ao backlog, gravando, o que sobrou de um ciclo que acabou, e anota o fechamento", async () => {
    const lastWeekStart = "2026-11-01";
    const leftover = newTaskSchema.parse({
      id: "old",
      title: "Sobrou",
      cycleStart: lastWeekStart,
      stage: "doing",
    });
    const { result } = await renderPageHook({ tasks: [leftover] });

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ focusRows: [] });
    expect((await savedTasks())[0]?.cycleStart).toBeNull();
    expect(await savedClosings()).toEqual([{ cycleStart: lastWeekStart, plannedCount: 1 }]);
  });
});

describe("useTodayPage: concluir", () => {
  it("concluir uma tarefa sem valor tira da lista e conta no ciclo", async () => {
    const task = newTaskSchema.parse({
      id: "a",
      title: "Ligar",
      dueDate: today,
      cycleStart,
    });
    const { result } = await renderPageHook({ tasks: [task] });
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.completeTask("a"));

    await waitFor(() =>
      expect(result.current.view).toMatchObject({
        focusRows: [],
        cycle: { summaryText: "1 de 1" },
      }),
    );
  });

  it("concluir uma tarefa com valor abre a pergunta de lançar antes", async () => {
    const task = newTaskSchema.parse({
      id: "bill",
      title: "Pagar",
      dueDate: today,
      cycleStart,
      money: { amountInCents: 5000, direction: "expense", envelopeId: "groceries" },
    });
    const { result } = await renderPageHook({ tasks: [task] });
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.actions.completeTask("bill"));

    await waitFor(() => expect(result.current.completion).not.toBeNull());
    expect(result.current.view).toMatchObject({ focusRows: [{ title: "Pagar" }] });
  });
});
