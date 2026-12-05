import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ServicesProvider } from "../../../controllers/_controller.context";
import { FakePlanDrafter } from "../../../infra/chat-engines/fake-plan-drafter";
import { FixedClock } from "../../../infra/fixed-clock";
import { InMemoryChatRequestRepository } from "../../../repositories/chat-request.repository";
import { InMemoryCycleClosingRepository } from "../../../repositories/cycle-closing.repository";
import { InMemoryCycleReviewRepository } from "../../../repositories/cycle-review.repository";
import { InMemoryEnvelopeRepository } from "../../../repositories/envelope.repository";
import { InMemoryGoalRepository } from "../../../repositories/goal.repository";
import { InMemoryOpeningBalanceRepository } from "../../../repositories/opening-balance.repository";
import { InMemoryTaskRepository } from "../../../repositories/task.repository";
import { InMemoryTransactionRepository } from "../../../repositories/transaction.repository";
import { envelopeSchema } from "../../../schemas/envelope.schema";
import { newTaskSchema, type Task } from "../../../schemas/task.schema";
import { newTransactionSchema, type Transaction } from "../../../schemas/transaction.schema";
import { ChatService } from "../../../services/chat.service";
import { CycleReviewService } from "../../../services/cycle-review.service";
import { CycleSettlementService } from "../../../services/cycle-settlement.service";
import { EnvelopeService } from "../../../services/envelope.service";
import { GoalService } from "../../../services/goal.service";
import { OpeningBalanceService } from "../../../services/opening-balance.service";
import { TaskService } from "../../../services/task.service";
import { TaskStageChangeService } from "../../../services/task-stage-change.service";
import { TransactionService } from "../../../services/transaction.service";
import { MoneyPage } from "./money-page";

afterEach(cleanup);

const today = "2026-11-13";
const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

function renderPage(
  seed: { transactions?: Transaction[]; openingBalanceInCents?: number; tasks?: Task[] } = {},
) {
  const { tasks = [] } = seed;
  const clock = new FixedClock(today);
  const envelopeRepository = new InMemoryEnvelopeRepository([groceries]);
  const transactions = new InMemoryTransactionRepository(seed.transactions);
  const openingBalance = new InMemoryOpeningBalanceRepository(seed.openingBalanceInCents);
  const transactionService = new TransactionService(transactions, envelopeRepository, clock);
  const finance = {
    transactionService,
    envelopeService: new EnvelopeService(envelopeRepository),
    openingBalanceService: new OpeningBalanceService(openingBalance),
  };
  const taskRepository = new InMemoryTaskRepository(tasks);
  const taskService = new TaskService(taskRepository, clock);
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
      taskRepository,
      new InMemoryCycleClosingRepository(),
      taskService,
      clock,
    ),
    taskService,
    taskStageChangeService: new TaskStageChangeService(taskRepository, transactionService, clock),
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
        <MoneyPage />
      </ServicesProvider>
    </QueryClientProvider>,
  );
  return openingBalance;
}

const buyGroceries = newTransactionSchema.parse({
  id: "tx-1",
  kind: "expense",
  amountInCents: 14160,
  date: today,
  description: "Mercado do bairro",
  envelopeId: "groceries",
});

describe("MoneyPage: concluir uma tarefa a pagar", () => {
  const electricityBill = newTaskSchema.parse({
    id: "luz",
    title: "Pagar conta de luz",
    money: { amountInCents: 18740, direction: "expense", envelopeId: "groceries" },
  });

  it("lança o gasto, tira a tarefa de 'a pagar' e marca o lançamento como de uma tarefa", async () => {
    renderPage({ openingBalanceInCents: 0, tasks: [electricityBill] });

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Lançar e concluir" }),
    );

    expect(await screen.findByText("de uma tarefa")).not.toBeNull();
    expect(screen.getByText("Nada a pagar ou receber")).not.toBeNull();
    expect(screen.getByText("− R$ 187,40")).not.toBeNull();
  });

  it("'Só concluir' tira de 'a pagar' sem criar lançamento", async () => {
    renderPage({ openingBalanceInCents: 0, tasks: [electricityBill] });

    fireEvent.click(await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Só concluir" }),
    );

    expect(await screen.findByText("Nada a pagar ou receber")).not.toBeNull();
    expect(screen.getByText("Nenhum lançamento")).not.toBeNull();
  });
});

describe("MoneyPage", () => {
  it("mostra o mês, os envelopes e explica quando não há lançamentos", async () => {
    renderPage({ openingBalanceInCents: 0 });

    expect(await screen.findByText("Novembro de 2026")).not.toBeNull();
    expect(screen.getByText("Envelopes de novembro")).not.toBeNull();
    expect(screen.getByText("Restam R$ 1.100,00")).not.toBeNull();
    expect(screen.getByText("Nenhum lançamento")).not.toBeNull();
  });

  it("pede o saldo inicial na primeira vez e guarda o que for informado", async () => {
    const data = renderPage();

    const sheet = within(await screen.findByRole("dialog", { name: "Saldo inicial" }));
    fireEvent.change(sheet.getByLabelText("Saldo hoje"), { target: { value: "4200" } });
    fireEvent.click(sheet.getByRole("button", { name: "Salvar" }));

    await waitFor(async () => expect(await data.get()).toBe(420000));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("R$ 4.200,00")).not.toBeNull();
  });

  it("deixa fechar o pedido de saldo com Agora não", async () => {
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Agora não" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "informar saldo inicial" })).not.toBeNull();
  });

  it("registra um gasto pela folha Adicionar", async () => {
    renderPage({ openingBalanceInCents: 0 });
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));

    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "42,90" } });
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Almoço" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Almoço")).not.toBeNull();
    expect(screen.getByText("− R$ 42,90")).not.toBeNull();
  });

  it("avisa quando a descrição está vazia", async () => {
    renderPage({ openingBalanceInCents: 0 });
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "10" } });

    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Escreva uma descrição curta.");
  });

  it("exclui um lançamento em dois passos", async () => {
    renderPage({ transactions: [buyGroceries], openingBalanceInCents: 0 });
    fireEvent.click(await screen.findByText("Mercado do bairro"));

    const sheet = within(screen.getByRole("dialog"));
    fireEvent.click(sheet.getByRole("button", { name: "Excluir lançamento" }));
    fireEvent.click(sheet.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() => expect(screen.queryByText("Mercado do bairro")).toBeNull());
  });

  it("filtra os lançamentos tocando no envelope", async () => {
    renderPage({ transactions: [buyGroceries], openingBalanceInCents: 0 });
    await screen.findByText("Mercado do bairro");

    fireEvent.click(screen.getByRole("button", { name: /^Mercado R/ }));

    expect(await screen.findByText("Mostrando Mercado · limpar")).not.toBeNull();
  });
});
