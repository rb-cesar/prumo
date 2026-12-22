import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { today } from "@/tests/freeze-day";
import { renderWithQuery } from "@/tests/render-with-query";
import { backlogTask, expenseCompletion, listedTask } from "@/tests/tasks";
import { TasksPage } from "./tasks-page";

afterEach(cleanup);

const bill = listedTask({
  money: { amountInCents: 18420, direction: "expense", envelopeId: "groceries" },
});

/** A tela com a tarefa a pagar e a pergunta de concluir já respondida pela API. */
function renderWithBill() {
  fakeApi.hasTasks([bill]);
  fakeApi.answer("GET /tasks/task-1/completion", 200, { completion: expenseCompletion() });
  fakeApi.answer("PUT /tasks/task-1/stage", 204);
  renderWithQuery(<TasksPage />);
}

async function askToComplete() {
  fireEvent.click(await screen.findByRole("button", { name: `Concluir: ${bill.title}` }));
  return within(await screen.findByRole("dialog"));
}

const stageRequests = () => fakeApi.requestsTo("PUT /tasks/task-1/stage");

async function openAddSheet() {
  fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
  return within(screen.getByRole("dialog"));
}

describe("TasksPage", () => {
  it("mostra as tarefas do ciclo e o intervalo do ciclo", async () => {
    fakeApi.hasTasks([listedTask()]);
    renderWithQuery(<TasksPage />);

    expect(await screen.findByText("Pagar conta de luz")).not.toBeNull();
    expect(screen.getByText("Ciclo 8 a 14 nov")).not.toBeNull();
  });

  it("sem resposta da API, avisa e deixa tentar de novo", async () => {
    fakeApi.goOffline();
    renderWithQuery(<TasksPage />);
    const retry = await screen.findByRole("button", { name: "Tentar de novo" });

    fakeApi.goOffline(false);
    fireEvent.click(retry);

    expect(await screen.findByText("Nada a fazer neste filtro")).not.toBeNull();
  });

  it("concluir uma tarefa com valor pergunta e, se lançar, manda o lançamento", async () => {
    renderWithBill();
    const sheet = await askToComplete();
    expect(sheet.getByText("Mercado depois de lançar")).not.toBeNull();

    fireEvent.click(sheet.getByRole("button", { name: "Lançar e concluir" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // O envelope é o da tarefa: a API já o conhece.
    expect(stageRequests()).toMatchObject([
      { body: { stage: "done", posting: { envelopeId: null } } },
    ]);
  });

  it("sem envelope na tarefa, vai o escolhido na pergunta", async () => {
    renderWithBill();
    const completion = expenseCompletion({ envelopeIdFromTask: null });
    fakeApi.answer("GET /tasks/task-1/completion", 200, { completion });
    const sheet = await askToComplete();

    fireEvent.change(sheet.getByLabelText("Envelope"), { target: { value: "groceries" } });
    fireEvent.click(sheet.getByRole("button", { name: "Lançar e concluir" }));

    await waitFor(() =>
      expect(stageRequests()).toMatchObject([{ body: { posting: { envelopeId: "groceries" } } }]),
    );
  });

  it("'Só concluir' conclui sem lançar", async () => {
    renderWithBill();
    const sheet = await askToComplete();

    fireEvent.click(sheet.getByRole("button", { name: "Só concluir" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(stageRequests()).toMatchObject([{ body: { stage: "done", posting: null } }]);
  });

  it("se a API falhar, a pergunta fica aberta e tentar de novo não lança duas vezes", async () => {
    renderWithBill();
    fakeApi.answer("PUT /tasks/task-1/stage", 500);
    const sheet = await askToComplete();
    const post = () => sheet.getByRole("button", { name: "Lançar e concluir" });

    fireEvent.click(post());
    expect((await sheet.findByRole("alert")).textContent).toContain("Confira a internet");
    fakeApi.answer("PUT /tasks/task-1/stage", 204);
    fireEvent.click(post());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const [first, second] = stageRequests();
    expect(second?.body).toEqual(first?.body);
  });

  it("fechar a pergunta não manda nada", async () => {
    renderWithBill();
    await askToComplete();

    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(stageRequests()).toEqual([]);
  });

  it("reabre uma tarefa feita", async () => {
    fakeApi.hasTasks([listedTask({ stage: "done", doneDate: today })]);
    fakeApi.answer("PUT /tasks/task-1/stage", 204);
    renderWithQuery(<TasksPage />);
    fireEvent.click(await screen.findByRole("tab", { name: /Feito/ }));

    fireEvent.click(screen.getByRole("button", { name: "Reabrir: Pagar conta de luz" }));

    await waitFor(() => expect(stageRequests()).toMatchObject([{ body: { stage: "todo" } }]));
  });

  it("cria uma tarefa pela folha Adicionar e a lista é lida de novo", async () => {
    fakeApi.answer("POST /tasks", 201);
    renderWithQuery(<TasksPage />);
    const sheet = await openAddSheet();
    fireEvent.change(sheet.getByLabelText("O que precisa ser feito?"), {
      target: { value: "Ligar para a dentista" },
    });
    fireEvent.change(sheet.getByLabelText("Prazo"), { target: { value: today } });
    fireEvent.change(sheet.getByLabelText("Horário (opcional)"), { target: { value: "20:30" } });
    fakeApi.hasTasks([listedTask({ title: "Ligar para a dentista" })]);

    fireEvent.click(sheet.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Ligar para a dentista")).not.toBeNull();
    expect(fakeApi.requestsTo("POST /tasks")).toMatchObject([
      { body: { dueDate: today, dueTime: "20:30", placement: "cycle", money: null } },
    ]);
  });

  it("o horário só pode ser preenchido com prazo, e apagar o prazo apaga o horário", async () => {
    renderWithQuery(<TasksPage />);
    const sheet = await openAddSheet();
    const time = sheet.getByLabelText("Horário (opcional)") as HTMLInputElement;
    expect(time.disabled).toBe(true);
    fireEvent.change(sheet.getByLabelText("Prazo"), { target: { value: today } });
    fireEvent.change(time, { target: { value: "20:30" } });

    fireEvent.change(sheet.getByLabelText("Prazo"), { target: { value: "" } });

    expect([time.value, time.disabled]).toEqual(["", true]);
  });

  it.each([
    ["sem título", "", "", "Escreva o que precisa ser feito."],
    ["com valor que não é número", "Luz", "abc", "O valor não parece certo."],
    ["com valor zero", "Luz", "0", "O valor não parece certo."],
  ])("não manda uma tarefa %s", async (_case, title, amountText, message) => {
    renderWithQuery(<TasksPage />);
    const sheet = await openAddSheet();
    fireEvent.change(sheet.getByLabelText("O que precisa ser feito?"), {
      target: { value: title },
    });
    fireEvent.change(sheet.getByLabelText("Valor, se tiver (opcional)"), {
      target: { value: amountText },
    });

    fireEvent.click(sheet.getByRole("button", { name: "Salvar" }));

    expect((await sheet.findByRole("alert")).textContent).toContain(message);
    expect(fakeApi.requestsTo("POST /tasks")).toEqual([]);
  });

  it("muda a etapa pela folha de detalhes", async () => {
    fakeApi.hasTasks([listedTask()]);
    fakeApi.answer("PUT /tasks/task-1/stage", 204);
    renderWithQuery(<TasksPage />);
    fireEvent.click(await screen.findByText("Pagar conta de luz"));

    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Fazendo" }));

    await waitFor(() => expect(stageRequests()).toMatchObject([{ body: { stage: "doing" } }]));
  });

  it("devolve ao backlog pela folha de detalhes", async () => {
    fakeApi.hasTasks([listedTask()]);
    fakeApi.answer("PUT /tasks/task-1/placement", 204);
    renderWithQuery(<TasksPage />);
    fireEvent.click(await screen.findByText("Pagar conta de luz"));

    fireEvent.click(screen.getByRole("button", { name: "Mover para o backlog" }));

    await waitFor(() =>
      expect(fakeApi.requestsTo("PUT /tasks/task-1/placement")).toMatchObject([
        { body: { placement: "backlog" } },
      ]),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("excluir pede confirmação", async () => {
    fakeApi.hasTasks([backlogTask()]);
    fakeApi.answer("DELETE /tasks/task-1", 204);
    renderWithQuery(<TasksPage />);
    fireEvent.click(await screen.findByRole("tab", { name: /Backlog/ }));
    fireEvent.click(screen.getByText("Pagar conta de luz"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir tarefa" }));
    expect(fakeApi.requestsTo("DELETE /tasks/task-1")).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() => expect(fakeApi.requestsTo("DELETE /tasks/task-1")).toHaveLength(1));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
