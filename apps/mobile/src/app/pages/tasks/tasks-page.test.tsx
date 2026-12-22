import { cleanup, fireEvent, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { renderWithQuery } from "@/tests/render-with-query";
import { listedTask, milestoneSummary } from "@/tests/tasks";
import { TasksPage } from "./tasks-page";

afterEach(cleanup);

const open = () =>
  renderWithQuery(
    <MemoryRouter>
      <TasksPage />
    </MemoryRouter>,
  );

describe("Tarefas", () => {
  it("abre nos milestones, com o andamento de cada um", async () => {
    fakeApi.hasMilestones([milestoneSummary({ taskCount: 5, closedCount: 2, progress: 0.4 })], 3);
    open();

    expect(await screen.findByText("Reforma do quarto")).not.toBeNull();
    expect(screen.getByText("2 de 5 tarefas")).not.toBeNull();
    expect(screen.getByText("3 tarefas soltas")).not.toBeNull();
  });

  it("em Todas as tarefas, filtra as que têm valor", async () => {
    const money = { amountInCents: 9990, direction: "expense", envelopeId: null } as const;
    fakeApi.hasTasks([
      listedTask({ money }),
      listedTask({ id: "task-2", title: "Ligar para o dentista" }),
    ]);
    open();

    fireEvent.click(await screen.findByRole("tab", { name: "Todas as tarefas" }));
    fireEvent.click(screen.getByRole("button", { name: "Com valor" }));

    expect(screen.getByText("Pagar conta de luz")).not.toBeNull();
    expect(screen.queryByText("Ligar para o dentista")).toBeNull();
  });
});
