import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { freezeDay, today } from "@/tests/freeze-day";
import { dentist } from "@/tests/goals";
import { savedGoals, savedTransactions, seedGoals } from "@/tests/records";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { useGoalCard } from "./use-goal-card";

async function renderCardHook(goal = dentist) {
  freezeDay();
  await seedGoals([goal]);
  const { result } = renderHookWithQuery(() => useGoalCard("dentist"));
  /** Digita o valor e toca em Guardar. */
  async function contribute(amountText: string) {
    act(() => result.current.actions.changeAmount(amountText));
    await act(() => result.current.actions.contribute());
  }
  return { result, contribute };
}

describe("useGoalCard: aporte", () => {
  it("o aporte vira lançamento de hoje, que sai do saldo, e limpa o campo", async () => {
    const { result, contribute } = await renderCardHook();

    await contribute("200");

    expect(result.current.view).toMatchObject({ amountText: "", errorText: null });
    const [contribution] = await savedTransactions();
    expect(contribution).toMatchObject({
      kind: "saving",
      amountInCents: 20000,
      date: today,
      description: "Aporte: Dentista",
      goalId: "dentist",
    });
  });

  it.each(["abc", "0", ""])("recusa o aporte %j e não grava nada", async (amountText) => {
    const { result, contribute } = await renderCardHook();

    await contribute(amountText);

    expect(result.current.view.errorText).toBe(
      "O valor não parece certo. Use um formato como 120,50.",
    );
    expect(await savedTransactions()).toEqual([]);
  });

  it("uma meta concluída ainda aceita aporte", async () => {
    const done = { ...dentist, initialSavedInCents: 80000 };
    const { contribute } = await renderCardHook(done);

    await contribute("50");

    expect(await savedTransactions()).toHaveLength(1);
  });
});

describe("useGoalCard: excluir meta", () => {
  it("a meta é excluída e os aportes continuam no financeiro", async () => {
    const { result, contribute } = await renderCardHook();
    await contribute("100");

    act(() => result.current.actions.remove());

    await waitFor(async () => expect(await savedGoals()).toEqual([]));
    expect(await savedTransactions()).toHaveLength(1);
  });
});
