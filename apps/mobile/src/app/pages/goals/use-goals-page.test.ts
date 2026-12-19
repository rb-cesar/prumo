import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { dentist, trip } from "@/tests/goals";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { useGoalsPage } from "./use-goals-page";

describe("useGoalsPage: os três estados", () => {
  it("começa carregando e depois mostra as metas da aba de curto prazo", async () => {
    fakeApi.hasGoals([dentist, trip]);
    const { result } = renderHookWithQuery(() => useGoalsPage());

    expect(result.current.state.status).toBe("loading");
    expect(result.current.view).toBeNull();
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toMatchObject({ horizon: "short", cards: [{ id: dentist.id }] });
  });

  it("sem internet mostra o erro, e tentar de novo carrega", async () => {
    fakeApi.goOffline();
    const { result } = renderHookWithQuery(() => useGoalsPage());
    await waitFor(() => expect(result.current.state.status).toBe("error"));

    fakeApi.goOffline(false);
    act(() => result.current.controls.reload());

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
  });

  it("sem metas, mostra a aba de curto prazo vazia, sem erro", async () => {
    const { result } = renderHookWithQuery(() => useGoalsPage());

    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.view).toEqual({ horizon: "short", cards: [] });
  });

  it("troca de aba na hora, sem pedir de novo à API", async () => {
    fakeApi.hasGoals([dentist, trip]);
    const { result } = renderHookWithQuery(() => useGoalsPage());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.controls.selectHorizon("long"));

    expect(result.current.view).toMatchObject({ horizon: "long", cards: [{ id: trip.id }] });
    expect(fakeApi.requestsTo("GET /goals")).toHaveLength(1);
  });
});
