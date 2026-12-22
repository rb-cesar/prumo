import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { transaction } from "@/tests/finances";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { useMoneyPage } from "./use-money-page";

async function renderPageHook() {
  const hook = renderHookWithQuery(() => useMoneyPage());
  await waitFor(() => expect(hook.result.current.state.status).toBe("ready"));
  return hook;
}

describe("useMoneyPage", () => {
  it("sem resposta da API, mostra o erro", async () => {
    fakeApi.goOffline();
    const { result } = renderHookWithQuery(() => useMoneyPage());

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("filtra por envelope e limpa tocando de novo", async () => {
    fakeApi.hasFinances({ transactions: [transaction()] });
    const { result } = await renderPageHook();

    act(() => result.current.controls.toggleEnvelopeFilter("housing"));
    expect(result.current.view).toMatchObject({
      envelopeFilter: { name: "Moradia" },
      dayGroups: [],
    });

    act(() => result.current.controls.toggleEnvelopeFilter("housing"));
    expect(result.current.view?.envelopeFilter).toBeNull();
  });

  it("pede o saldo inicial sozinho e, fechado, não pede de novo", async () => {
    fakeApi.hasFinances({ needsOpeningBalance: true });
    const { result } = await renderPageHook();
    expect(result.current.state.openSheet).toEqual({ kind: "opening-balance" });

    act(() => result.current.controls.closeSheet());

    expect(result.current.state.openSheet).toBeNull();
  });

  it("uma exclusão que falha vira um aviso", async () => {
    fakeApi.hasFinances({ transactions: [transaction()] });
    fakeApi.answer("DELETE /transactions/tx-1", 500);
    const { result } = await renderPageHook();

    act(() => result.current.actions.removeTransaction("tx-1"));

    await waitFor(() => expect(result.current.state.failureText).toContain("Confira a internet"));
  });
});
