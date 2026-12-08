import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ServicesProvider } from "@/controllers/_controller.context";
import { FakePlanDrafter } from "@/infra/chat-engines/fake-plan-drafter";
import { InMemoryChatRequestRepository } from "@/repositories/chat-request.repository";
import { InMemoryCycleClosingRepository } from "@/repositories/cycle-closing.repository";
import { InMemoryCycleReviewRepository } from "@/repositories/cycle-review.repository";
import { InMemoryEnvelopeRepository } from "@/repositories/envelope.repository";
import { InMemoryGoalRepository } from "@/repositories/goal.repository";
import { InMemoryOpeningBalanceRepository } from "@/repositories/opening-balance.repository";
import { InMemoryTaskRepository } from "@/repositories/task.repository";
import { InMemoryTransactionRepository } from "@/repositories/transaction.repository";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { newTaskSchema, type Task } from "@/schemas/task.schema";
import { ChatService } from "@/services/chat.service";
import { CycleService } from "@/services/cycle.service";
import { CycleReviewService } from "@/services/cycle-review.service";
import { CycleSettlementService } from "@/services/cycle-settlement.service";
import { EnvelopeService } from "@/services/envelope.service";
import { GoalService } from "@/services/goal.service";
import { OpeningBalanceService } from "@/services/opening-balance.service";
import { TaskService } from "@/services/task.service";
import { TaskStageChangeService } from "@/services/task-stage-change.service";
import { TransactionService } from "@/services/transaction.service";
import { FixedClock } from "@/tests/fixed-clock";
import { TasksPage } from "./tasks-page";

afterEach(cleanup);

const today = "2026-11-13";

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

function renderPage(seed: Task[] = []) {
  const tasks = new InMemoryTaskRepository(seed);
  const clock = new FixedClock(today);
  const envelopeRepository = new InMemoryEnvelopeRepository([groceries]);
  const transactions = new InMemoryTransactionRepository();
  const openingBalance = new InMemoryOpeningBalanceRepository();
  const transactionService = new TransactionService(transactions, envelopeRepository, clock);
  const finance = {
    transactionService,
    envelopeService: new EnvelopeService(envelopeRepository),
    openingBalanceService: new OpeningBalanceService(openingBalance),
  };
  const taskService = new TaskService(tasks, clock);
  const fakes = {
    chatService: new ChatService(
      new InMemoryChatRequestRepository(),
      new FakePlanDrafter(),
      transactionService,
      taskService,
      clock,
      () => "id-1",
    ),
    cycleReviewService: new CycleReviewService(new InMemoryCycleReviewRepository(), clock),
    cycleSettlementService: new CycleSettlementService(
      tasks,
      new InMemoryCycleClosingRepository(),
      taskService,
      clock,
    ),
    taskService,
    taskStageChangeService: new TaskStageChangeService(tasks, transactionService, clock),
    ...finance,
    clock,
    generateId: () => "new-id",
  };
  const goalService = new GoalService(new InMemoryGoalRepository(), transactionService, clock);
  const services = { ...fakes, goalService };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ServicesProvider services={services}>
        <TasksPage />
      </ServicesProvider>
    </QueryClientProvider>,
  );
  return { tasks, transactions };
}

function paidTask(envelopeId: string | null) {
  return newTaskSchema.parse({
    id: "feira",
    title: "Fazer a feira",
    cycleStart: new CycleService().containing(today).start,
    money: { amountInCents: 18420, direction: "expense", envelopeId },
  });
}

describe("TasksPage", () => {
  it("mostra as tarefas do ciclo e o intervalo do ciclo", async () => {
    renderPage([
      newTaskSchema.parse({
        id: "a",
        title: "Pagar conta de luz",
        cycleStart: new CycleService().containing(today).start,
      }),
    ]);

    expect(await screen.findByText("Pagar conta de luz")).not.toBeNull();
    expect(screen.getByText("Ciclo 8 a 14 nov")).not.toBeNull();
  });

  it("explica o que fazer quando não há nada a fazer", async () => {
    renderPage();

    expect(await screen.findByText("Nada a fazer neste filtro")).not.toBeNull();
  });

  it("conclui uma tarefa ao tocar no círculo", async () => {
    renderPage([
      newTaskSchema.parse({
        id: "a",
        title: "Pagar conta de luz",
        cycleStart: new CycleService().containing(today).start,
      }),
    ]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" }));

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Feito/ }).textContent).toContain("1"),
    );
  });

  it("concluir uma tarefa com valor pergunta e, se lançar, cria o gasto no envelope", async () => {
    const { transactions } = renderPage([paidTask("groceries")]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    const sheet = within(await screen.findByRole("dialog"));
    expect(sheet.getByText("Mercado depois de lançar")).not.toBeNull();
    fireEvent.click(sheet.getByRole("button", { name: "Lançar e concluir" }));

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Feito/ }).textContent).toContain("1"),
    );
    const [transaction] = await transactions.list();
    expect(transaction).toMatchObject({
      kind: "expense",
      amountInCents: 18420,
      envelopeId: "groceries",
      taskId: "feira",
      date: today,
    });
  });

  it("'Só concluir' conclui sem lançar nada", async () => {
    const { transactions } = renderPage([paidTask("groceries")]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Só concluir" }),
    );

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Feito/ }).textContent).toContain("1"),
    );
    expect(await transactions.list()).toEqual([]);
  });

  it("deixa escolher o envelope quando a tarefa a pagar ainda não tem um", async () => {
    const { transactions } = renderPage([paidTask(null)]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    const sheet = within(await screen.findByRole("dialog"));
    fireEvent.change(sheet.getByLabelText("Envelope"), { target: { value: "groceries" } });
    fireEvent.click(sheet.getByRole("button", { name: "Lançar e concluir" }));

    await waitFor(async () => expect((await transactions.list())[0]?.envelopeId).toBe("groceries"));
  });

  it("fechar a pergunta não conclui nem lança", async () => {
    const { transactions } = renderPage([paidTask("groceries")]);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    fireEvent.click(await screen.findByRole("button", { name: "Fechar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("tab", { name: /A fazer/ }).textContent).toContain("1");
    expect(await transactions.list()).toEqual([]);
  });

  it("a pergunta de concluir abre por cima da folha de detalhes", async () => {
    renderPage([paidTask("groceries")]);
    fireEvent.click(await screen.findByText("Fazer a feira"));
    const detailSheet = within(await screen.findByRole("dialog", { name: "Fazer a feira" }));

    fireEvent.click(detailSheet.getByRole("button", { name: "Feito" }));

    await waitFor(() => {
      const openSheets = screen.getAllByRole("dialog");
      const topSheet = openSheets[openSheets.length - 1];
      expect(topSheet?.getAttribute("aria-label")).toBe("Concluir e lançar no financeiro?");
    });
  });

  it("reabrir a tarefa remove o lançamento que ela gerou", async () => {
    const { transactions } = renderPage([paidTask("groceries")]);
    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Fazer a feira" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Lançar e concluir" }),
    );
    fireEvent.click(await screen.findByRole("tab", { name: /Feito/ }));

    fireEvent.click(await screen.findByRole("button", { name: "Reabrir: Fazer a feira" }));

    await waitFor(async () => expect(await transactions.list()).toEqual([]));
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /A fazer/ }).textContent).toContain("1"),
    );
  });

  it("cria uma tarefa pela folha Adicionar", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));

    fireEvent.change(screen.getByLabelText("O que precisa ser feito?"), {
      target: { value: "Pagar a internet" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Pagar a internet")).not.toBeNull();
  });

  it("o horário só pode ser preenchido depois de escolher o prazo", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
    const time = screen.getByLabelText("Horário (opcional)") as HTMLInputElement;
    expect(time.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Prazo"), { target: { value: today } });

    expect(time.disabled).toBe(false);
  });

  it("apagar o prazo apaga o horário", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
    const time = screen.getByLabelText("Horário (opcional)") as HTMLInputElement;
    fireEvent.change(screen.getByLabelText("Prazo"), { target: { value: today } });
    fireEvent.change(time, { target: { value: "20:30" } });

    fireEvent.change(screen.getByLabelText("Prazo"), { target: { value: "" } });

    expect([time.value, time.disabled]).toEqual(["", true]);
  });

  it("cria uma tarefa com prazo e horário", async () => {
    renderPage();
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
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Escreva o que precisa ser feito.");
  });

  it("puxa uma tarefa do backlog para o ciclo", async () => {
    renderPage([newTaskSchema.parse({ id: "a", title: "Renovar o passaporte" })]);
    fireEvent.click(await screen.findByRole("tab", { name: /Backlog/ }));

    fireEvent.click(await screen.findByRole("button", { name: "Puxar" }));

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Ciclo/ }).textContent).toContain("1"),
    );
  });

  it("muda a etapa pela folha de detalhes", async () => {
    renderPage([
      newTaskSchema.parse({
        id: "a",
        title: "Revisar o orçamento",
        cycleStart: new CycleService().containing(today).start,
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
    const { tasks } = renderPage([paidTask("groceries")]);
    fireEvent.click(await screen.findByText("Fazer a feira"));

    fireEvent.click(await screen.findByRole("button", { name: "Mover para o backlog" }));

    await waitFor(async () => expect((await tasks.list())[0]?.cycleStart).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("excluir pede confirmação e só então apaga", async () => {
    const { tasks } = renderPage([paidTask("groceries")]);
    fireEvent.click(await screen.findByText("Fazer a feira"));
    fireEvent.click(await screen.findByRole("button", { name: "Excluir tarefa" }));
    expect(await tasks.list()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() => expect(screen.queryByText("Fazer a feira")).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
