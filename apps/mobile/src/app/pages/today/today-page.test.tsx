import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { freezeDay } from "@/tests/freeze-day";
import { renderWithQuery } from "@/tests/render-with-query";
import { dueTodayTask, listedTask } from "@/tests/tasks";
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

describe("Hoje", () => {
  it("mostra quanto dá para gastar e só as tarefas de hoje e atrasadas", async () => {
    fakeApi.hasTasks([dueTodayTask(), listedTask({ id: "task-2", title: "Sem prazo nenhum" })]);
    open();

    expect(await screen.findByText("Pagar conta de luz")).not.toBeNull();
    expect(screen.getByText("R$ 158,33", { normalizer: (text) => text.replace(/\s/g, " ") }));
    expect(screen.queryByText("Sem prazo nenhum")).toBeNull();
  });

  it("tocar no círculo fecha a tarefa, e o aviso deixa desfazer", async () => {
    fakeApi.hasTasks([dueTodayTask()]);
    fakeApi.answer("PUT /tasks/task-1/status", 204);
    open();

    fireEvent.click(await screen.findByRole("button", { name: "Fechar: Pagar conta de luz" }));
    fireEvent.click(await screen.findByRole("button", { name: "Desfazer" }));

    await waitFor(() =>
      expect(fakeApi.requestsTo("PUT /tasks/task-1/status").map(({ body }) => body)).toEqual([
        { status: "closed" },
        { status: "open" },
      ]),
    );
  });

  it("cria uma tarefa só com o título", async () => {
    fakeApi.answer("POST /tasks", 201);
    open();

    fireEvent.click(await screen.findByRole("button", { name: "Nova tarefa" }));
    fireEvent.change(screen.getByLabelText("O que precisa ser feito?"), {
      target: { value: "Ligar para o dentista" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar tarefa" }));

    await waitFor(() => expect(fakeApi.requestsTo("POST /tasks")).toHaveLength(1));
    expect(fakeApi.requestsTo("POST /tasks")[0]?.body).toMatchObject({
      title: "Ligar para o dentista",
      money: null,
      closedDate: null,
    });
  });
});
