import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { trip } from "@/tests/goals";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { expenseCompletion, listedTask } from "@/tests/tasks";
import { useTodayPage } from "./use-today-page";

async function renderPageHook() {
  const hook = renderHookWithQuery(() => useTodayPage());
  await waitFor(() => expect(hook.result.current.state.status).toBe("ready"));
  return hook;
}

const agenda = { focusTaskIds: ["task-1"], upcomingTaskIds: [], amountDueSoonInCents: 0 };

describe("useTodayPage", () => {
  it("sem resposta da API, mostra o erro", async () => {
    fakeApi.goOffline();
    const { result } = renderHookWithQuery(() => useTodayPage());

    await waitFor(() => expect(result.current.state.status).toBe("error"));
  });

  it("mostra a meta em foco que a API indicou", async () => {
    fakeApi.hasGoals([trip]);
    const { result } = await renderPageHook();

    expect(result.current.view?.focusGoal).toMatchObject({ title: "Viagem de julho" });
  });

  it("concluir uma tarefa sem valor vale na hora", async () => {
    fakeApi.hasTasks([listedTask()], { agenda });
    fakeApi.answer("PUT /tasks/task-1/stage", 204);
    const { result } = await renderPageHook();

    act(() => result.current.actions.completeTask("task-1"));

    await waitFor(() => expect(fakeApi.requestsTo("PUT /tasks/task-1/stage")).toHaveLength(1));
    expect(result.current.question).toBeNull();
  });

  it("concluir uma tarefa com valor abre a pergunta antes", async () => {
    const money = { amountInCents: 18420, direction: "expense", envelopeId: "groceries" } as const;
    fakeApi.hasTasks([listedTask({ money })], { agenda });
    fakeApi.answer("GET /tasks/task-1/completion", 200, { completion: expenseCompletion() });
    const { result } = await renderPageHook();

    act(() => result.current.actions.completeTask("task-1"));

    await waitFor(() => expect(result.current.question).not.toBeNull());
    expect(fakeApi.requestsTo("PUT /tasks/task-1/stage")).toEqual([]);
  });
});
