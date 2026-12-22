import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { renderWithQuery } from "@/tests/render-with-query";
import { listedTask, milestoneSummary } from "@/tests/tasks";
import { MilestonePage } from "./milestone-page";

afterEach(cleanup);

const open = () =>
  renderWithQuery(
    <MemoryRouter initialEntries={["/milestones/milestone-1"]}>
      <Routes>
        <Route path="/milestones/:milestoneId" element={<MilestonePage />} />
      </Routes>
    </MemoryRouter>,
  );

describe("Um milestone", () => {
  it("mostra as tarefas dele e o dinheiro, e deixa fechar", async () => {
    const expense = { plannedInCents: 20000, settledInCents: 0, openInCents: 20000 };
    fakeApi.hasMilestones([milestoneSummary({ taskCount: 1, expense })]);
    fakeApi.hasTasks([
      listedTask({ title: "Comprar a tinta", milestoneId: "milestone-1" }),
      listedTask({ id: "task-2", title: "De fora" }),
    ]);
    fakeApi.answer("PUT /milestones/milestone-1/status", 204);
    open();

    expect(await screen.findByText("Comprar a tinta")).not.toBeNull();
    expect(screen.getByText("Falta pagar")).not.toBeNull();
    expect(screen.queryByText("De fora")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Fechar milestone/ }));

    await waitFor(() =>
      expect(fakeApi.requestsTo("PUT /milestones/milestone-1/status")[0]?.body).toEqual({
        status: "closed",
      }),
    );
  });
});
