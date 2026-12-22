import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { transaction } from "@/tests/finances";
import { historyOf } from "@/tests/history";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { useHistoryPage } from "./use-history-page";

async function renderPageHook() {
  const hook = renderHookWithQuery(() => useHistoryPage());
  await waitFor(() => expect(hook.result.current.state.status).toBe("ready"));
  return hook;
}

/** Um histórico com tantos eventos na cronologia. */
function answerWith(count: number, hasMore: boolean) {
  const events = Array.from({ length: count }, (_, index) => {
    const spending = transaction({ id: `tx-${index}` });
    return { source: "transaction" as const, date: spending.date, transaction: spending };
  });
  const timeline = { events, hasMore, envelopes: [] };
  fakeApi.answer("GET /history", 200, historyOf({ timeline }));
}

describe("useHistoryPage", () => {
  it("acerta os ciclos antes de ler e abre na visão Meses", async () => {
    const { result } = await renderPageHook();

    expect(result.current.state).toMatchObject({ tab: "months" });
    const endpoints = fakeApi.requests.map((request) => request.endpoint);
    expect(endpoints).toEqual(["POST /cycles/settle", "GET /history"]);
  });

  it("sem resposta da API, mostra o erro", async () => {
    fakeApi.goOffline();
    const { result } = renderHookWithQuery(() => useHistoryPage());

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("troca a visão", async () => {
    const { result } = await renderPageHook();

    act(() => result.current.controls.selectTab("timeline"));

    expect(result.current.state).toMatchObject({ tab: "timeline" });
  });

  it("o Ver mais pede mais eventos sem apagar os que já estão na tela", async () => {
    answerWith(30, true);
    const { result } = await renderPageHook();
    const shown = () => result.current.view?.timeline.groups.flatMap((group) => group.rows).length;
    answerWith(45, false);

    act(() => result.current.controls.showMoreTimeline());

    expect(shown()).toBe(30);
    await waitFor(() => expect(shown()).toBe(45));
    expect(fakeApi.requestsTo("GET /history")).toHaveLength(2);
  });
});
