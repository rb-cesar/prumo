import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { backlogTask, listedTask } from "@/tests/tasks";
import { useTasksPage } from "./use-tasks-page";

async function renderPageHook() {
  const hook = renderHookWithQuery(() => useTasksPage());
  await waitFor(() => expect(hook.result.current.state.status).toBe("ready"));
  return hook;
}

describe("useTasksPage", () => {
  it("acerta os ciclos antes de ler as tarefas", async () => {
    await renderPageHook();

    const endpoints = fakeApi.requests.map((request) => request.endpoint);
    expect(endpoints).toEqual(["POST /cycles/settle", "GET /tasks"]);
  });

  it("sem resposta da API, mostra o erro", async () => {
    fakeApi.goOffline();
    const { result } = renderHookWithQuery(() => useTasksPage());

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("concluir uma tarefa sem valor muda a etapa na hora", async () => {
    fakeApi.hasTasks([listedTask({ id: "a" })]);
    fakeApi.answer("PUT /tasks/a/stage", 204);
    const { result } = await renderPageHook();

    act(() => result.current.actions.toggleDone("a"));

    await waitFor(() =>
      expect(fakeApi.requestsTo("PUT /tasks/a/stage")).toMatchObject([
        { body: { stage: "done", posting: null } },
      ]),
    );
    expect(result.current.question).toBeNull();
  });

  it("puxa uma tarefa do backlog para o ciclo", async () => {
    fakeApi.hasTasks([backlogTask({ id: "a" })]);
    fakeApi.answer("PUT /tasks/a/placement", 204);
    const { result } = await renderPageHook();

    act(() => result.current.actions.pullToCycle("a"));

    await waitFor(() =>
      expect(fakeApi.requestsTo("PUT /tasks/a/placement")).toMatchObject([
        { body: { placement: "cycle" } },
      ]),
    );
  });

  it("um toque recusado vira um aviso", async () => {
    fakeApi.hasTasks([backlogTask({ id: "a" })]);
    fakeApi.refuse("PUT /tasks/a/placement", 404, "task-not-found");
    const { result } = await renderPageHook();

    act(() => result.current.actions.pullToCycle("a"));

    await waitFor(() =>
      expect(result.current.state.failureText).toBe("Essa tarefa não existe mais."),
    );
  });

  it("abre e fecha a folha de detalhes", async () => {
    fakeApi.hasTasks([listedTask({ id: "a" })]);
    const { result } = await renderPageHook();

    act(() => result.current.controls.openDetail("a"));
    expect(result.current.view?.detail).toMatchObject({ title: "Pagar conta de luz" });

    act(() => result.current.controls.closeSheet());
    expect(result.current.view?.detail).toBeNull();
  });
});
