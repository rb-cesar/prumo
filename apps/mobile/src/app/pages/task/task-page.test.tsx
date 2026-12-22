import { cleanup, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { renderWithQuery } from "@/tests/render-with-query";
import { listedTask } from "@/tests/tasks";
import { TaskPage } from "./task-page";

afterEach(cleanup);

describe("Uma tarefa", () => {
  it("mostra o valor e o que aconteceu com ela, e por quem", async () => {
    const money = { amountInCents: 9990, direction: "expense", envelopeId: "groceries" } as const;
    fakeApi.hasTasks([listedTask({ money })]);
    fakeApi.answer("GET /tasks/task-1/events", 200, {
      events: [
        {
          sequence: 1,
          taskId: "task-1",
          kind: "created",
          origin: "chat",
          happenedAt: "2026-11-13T12:00:00.000Z",
        },
      ],
    });
    renderWithQuery(
      <MemoryRouter initialEntries={["/tasks/task-1"]}>
        <Routes>
          <Route path="/tasks/:taskId" element={<TaskPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Criada pelo chat")).not.toBeNull();
    expect(screen.getByText("Despesa")).not.toBeNull();
    expect(screen.getByText("Mercado")).not.toBeNull();
    expect(screen.getByText("Sem milestone")).not.toBeNull();
  });
});
