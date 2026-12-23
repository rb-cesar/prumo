import { cleanup, fireEvent, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { freezeDay } from "@/tests/freeze-day";
import { renderWithQuery } from "@/tests/render-with-query";
import { dueTodayTask } from "@/tests/tasks";
import { TodayPage } from "./today-page";

beforeEach(() => {
  freezeDay();
});
afterEach(cleanup);

const open = () =>
  renderWithQuery(
    <MemoryRouter>
      <TodayPage />
    </MemoryRouter>,
  );

describe("Hoje sem internet", () => {
  it("avisa que não carregou e deixa tentar de novo", async () => {
    fakeApi.goOffline();
    open();

    const retry = await screen.findByRole("button", { name: "Tentar de novo" });
    fakeApi.goOffline(false);
    fakeApi.hasTasks([dueTodayTask()]);
    fireEvent.click(retry);

    expect(await screen.findByText("Pagar conta de luz")).not.toBeNull();
  });

  it("o toque que não grava é avisado", async () => {
    fakeApi.hasTasks([dueTodayTask()]);
    open();
    const close = await screen.findByRole("button", { name: "Fechar: Pagar conta de luz" });

    fakeApi.goOffline();
    fireEvent.click(close);

    expect((await screen.findByRole("alert")).textContent).toContain("Confira a internet");
  });
});
