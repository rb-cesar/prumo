import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { newTaskSchema, type Task } from "@/schemas/task.schema";
import { freezeDay, today } from "@/tests/freeze-day";
import { savedTasks, savedTransactions, seedTasks } from "@/tests/records";
import { renderWithQuery } from "@/tests/render-with-query";
import { TasksPage } from "./tasks-page";

afterEach(cleanup);

/** O domingo em que o ciclo de hoje começa. */
const cycleStart = "2026-11-08";

/** O banco de teste já vem com os envelopes do app, entre eles "Mercado" (`groceries`). */
async function renderPage(seed: Task[] = []) {
  freezeDay();
  await seedTasks(seed);
  renderWithQuery(<TasksPage />);
}

function paidTask(envelopeId: string | null) {
  return newTaskSchema.parse({
    id: "feira",
    title: "Fazer a feira",
    cycleStart,
    money: { amountInCents: 18420, direction: "expense", envelopeId },
  });
}

describe("TasksPage", () => {
  it("mostra as tarefas do ciclo e o intervalo do ciclo", async () => {
    await renderPage([
      newTaskSchema.parse({
        id: "a",
        title: "Pagar conta de luz",
        cycleStart,
      }),
    ]);

    expect(await screen.findByText("Pagar conta de luz")).not.toBeNull();
    expect(screen.getByText("Ciclo 8 a 14 nov")).not.toBeNull();
  });

  it("explica o que fazer quando não há nada a fazer", async () => {
    await renderPage();

    expect(await screen.findByText("Nada a fazer neste filtro")).not.toBeNull();
  });

  it("conclui uma tarefa ao tocar no círculo", async () => {
    await renderPage([
      newTaskSchema.parse({
        id: "a",
        title: "Pagar conta de luz",
        cycleStart,
      }),
    ]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" }));

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Feito/ }).textContent).toContain("1"),
    );
  });

  it("concluir uma tarefa com valor pergunta e, se lançar, cria o gasto no envelope", async () => {
    await renderPage([paidTask("groceries")]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    const sheet = within(await screen.findByRole("dialog"));
    expect(sheet.getByText("Mercado depois de lançar")).not.toBeNull();
    fireEvent.click(sheet.getByRole("button", { name: "Lançar e concluir" }));

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Feito/ }).textContent).toContain("1"),
    );
    const [transaction] = await savedTransactions();
    expect(transaction).toMatchObject({
      kind: "expense",
      amountInCents: 18420,
      envelopeId: "groceries",
      taskId: "feira",
      date: today,
    });
  });

  it("'Só concluir' conclui sem lançar nada", async () => {
    await renderPage([paidTask("groceries")]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Só concluir" }),
    );

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Feito/ }).textContent).toContain("1"),
    );
    expect(await savedTransactions()).toEqual([]);
  });

  it("deixa escolher o envelope quando a tarefa a pagar ainda não tem um", async () => {
    await renderPage([paidTask(null)]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    const sheet = within(await screen.findByRole("dialog"));
    fireEvent.change(sheet.getByLabelText("Envelope"), { target: { value: "groceries" } });
    fireEvent.click(sheet.getByRole("button", { name: "Lançar e concluir" }));

    await waitFor(async () => expect((await savedTransactions())[0]?.envelopeId).toBe("groceries"));
  });

  it("fechar a pergunta não conclui nem lança", async () => {
    await renderPage([paidTask("groceries")]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    fireEvent.click(await screen.findByRole("button", { name: "Fechar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("tab", { name: /A fazer/ }).textContent).toContain("1");
    expect(await savedTransactions()).toEqual([]);
  });

  it("a pergunta de concluir abre por cima da folha de detalhes", async () => {
    await renderPage([paidTask("groceries")]);
    fireEvent.click(await screen.findByText("Fazer a feira"));
    const detailSheet = within(await screen.findByRole("dialog", { name: "Fazer a feira" }));

    fireEvent.click(detailSheet.getByRole("button", { name: "Feito" }));

    await waitFor(() => {
      const openSheets = screen.getAllByRole("dialog");
      const topSheet = openSheets[openSheets.length - 1];
      expect(topSheet).toBe(
        screen.getByRole("dialog", { name: "Concluir e lançar no financeiro?" }),
      );
    });
  });

  it("reabrir a tarefa remove o lançamento que ela gerou", async () => {
    await renderPage([paidTask("groceries")]);
    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Lançar e concluir" }),
    );
    fireEvent.click(await screen.findByRole("tab", { name: /Feito/ }));

    fireEvent.click(await screen.findByRole("button", { name: "Reabrir: Fazer a feira" }));

    await waitFor(async () => expect(await savedTransactions()).toEqual([]));
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /A fazer/ }).textContent).toContain("1"),
    );
  });

  it("cria uma tarefa pela folha Adicionar", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));

    fireEvent.change(screen.getByLabelText("O que precisa ser feito?"), {
      target: { value: "Pagar a internet" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Pagar a internet")).not.toBeNull();
  });

  it("o horário só pode ser preenchido depois de escolher o prazo", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
    const time = screen.getByLabelText("Horário (opcional)") as HTMLInputElement;
    expect(time.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Prazo"), { target: { value: today } });

    expect(time.disabled).toBe(false);
  });

  it("apagar o prazo apaga o horário", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
    const time = screen.getByLabelText("Horário (opcional)") as HTMLInputElement;
    fireEvent.change(screen.getByLabelText("Prazo"), { target: { value: today } });
    fireEvent.change(time, { target: { value: "20:30" } });

    fireEvent.change(screen.getByLabelText("Prazo"), { target: { value: "" } });

    expect([time.value, time.disabled]).toEqual(["", true]);
  });

  it("cria uma tarefa com prazo e horário", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
    fireEvent.change(screen.getByLabelText("O que precisa ser feito?"), {
      target: { value: "Ligar para a dentista" },
    });
    fireEvent.change(screen.getByLabelText("Prazo"), { target: { value: today } });
    fireEvent.change(screen.getByLabelText("Horário (opcional)"), { target: { value: "20:30" } });

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Hoje · 20:30")).not.toBeNull();
  });

  it("avisa quando o título está vazio", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Escreva o que precisa ser feito.");
  });

  it("puxa uma tarefa do backlog para o ciclo", async () => {
    await renderPage([newTaskSchema.parse({ id: "a", title: "Renovar o passaporte" })]);
    fireEvent.click(await screen.findByRole("tab", { name: /Backlog/ }));

    fireEvent.click(await screen.findByRole("button", { name: "Puxar" }));

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Ciclo/ }).textContent).toContain("1"),
    );
  });

  it("muda a etapa pela folha de detalhes", async () => {
    await renderPage([
      newTaskSchema.parse({
        id: "a",
        title: "Revisar o orçamento",
        cycleStart,
      }),
    ]);
    fireEvent.click(await screen.findByText("Revisar o orçamento"));

    const sheet = within(screen.getByRole("dialog"));
    fireEvent.click(sheet.getByRole("button", { name: "Fazendo" }));

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Fazendo/ }).textContent).toContain("1"),
    );
  });

  it("devolve ao backlog pela folha de detalhes", async () => {
    await renderPage([paidTask("groceries")]);
    fireEvent.click(await screen.findByText("Fazer a feira"));

    fireEvent.click(await screen.findByRole("button", { name: "Mover para o backlog" }));

    await waitFor(async () => expect((await savedTasks())[0]?.cycleStart).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("excluir pede confirmação e só então apaga", async () => {
    await renderPage([paidTask("groceries")]);
    fireEvent.click(await screen.findByText("Fazer a feira"));
    fireEvent.click(await screen.findByRole("button", { name: "Excluir tarefa" }));
    expect(await savedTasks()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() => expect(screen.queryByText("Fazer a feira")).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
