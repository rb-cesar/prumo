import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { dentist } from "@/tests/goals";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { useGoalCard } from "./use-goal-card";

const CONTRIBUTE = `POST /goals/${dentist.id}/contributions`;
const REMOVE = `DELETE /goals/${dentist.id}`;

function renderCardHook() {
  fakeApi.answer(CONTRIBUTE, 201);
  const { result } = renderHookWithQuery(() => useGoalCard(dentist.id));
  /** Digita o valor e toca em Guardar. */
  async function contribute(amountText: string) {
    act(() => result.current.actions.changeAmount(amountText));
    await act(() => result.current.actions.contribute());
  }
  return { result, contribute };
}

const transactionIds = () =>
  fakeApi
    .requestsTo(CONTRIBUTE)
    .map((request) => (request.body as { transactionId: string }).transactionId);

describe("useGoalCard: aporte", () => {
  it("pede o aporte à API e limpa o campo", async () => {
    const { result, contribute } = renderCardHook();

    await contribute("200");

    expect(result.current.view).toMatchObject({ amountText: "", errorText: null });
    expect(fakeApi.requestsTo(CONTRIBUTE)).toMatchObject([
      { body: { transactionId: expect.any(String), amountInCents: 20000 } },
    ]);
  });

  it.each(["abc", "0", ""])("recusa o aporte %j sem nem chamar a API", async (amountText) => {
    const { result, contribute } = renderCardHook();

    await contribute(amountText);

    expect(result.current.view.errorText).toBe(
      "O valor não parece certo. Use um formato como 120,50.",
    );
    expect(fakeApi.requestsTo(CONTRIBUTE)).toEqual([]);
  });

  it("sem internet, avisa, mantém o valor e repete o mesmo pedido ao tentar de novo", async () => {
    const { result, contribute } = renderCardHook();
    fakeApi.goOffline();
    await contribute("200");
    expect(result.current.view.errorText).toContain("Confira a internet");
    expect(result.current.view.amountText).toBe("200");

    fakeApi.goOffline(false);
    await act(() => result.current.actions.contribute());
    expect(result.current.view.errorText).toBeNull();
    await contribute("50");

    const [failed, repeated, next] = transactionIds();
    expect(repeated).toBe(failed);
    expect(next).not.toBe(failed);
  });

  it("avisa quando a meta já não existe", async () => {
    const { result, contribute } = renderCardHook();
    fakeApi.refuse(CONTRIBUTE, 404, "goal-not-found");

    await contribute("200");

    expect(result.current.view.errorText).toBe("Essa meta não existe mais.");
  });
});

describe("useGoalCard: excluir meta", () => {
  it("pede à API, e avisa se não conseguiu", async () => {
    fakeApi.answer(REMOVE, 500);
    const { result } = renderCardHook();
    await act(() => result.current.actions.remove());
    expect(result.current.view.errorText).toContain("Não foi possível falar com o servidor");

    fakeApi.answer(REMOVE, 204);
    await act(() => result.current.actions.remove());
    expect(result.current.view.errorText).toBeNull();
    expect(fakeApi.requestsTo(REMOVE)).toHaveLength(2);
  });
});
