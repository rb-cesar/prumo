import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ServicesProvider } from "../controllers/_controller.context";
import { FakePlanDrafter } from "../infra/chat-engines/fake-plan-drafter";
import { FixedClock } from "../infra/fixed-clock";
import { InMemoryChatRequestRepository } from "../repositories/chat-request.repository";
import { InMemoryCycleClosingRepository } from "../repositories/cycle-closing.repository";
import { InMemoryCycleReviewRepository } from "../repositories/cycle-review.repository";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository";
import { InMemoryGoalRepository } from "../repositories/goal.repository";
import { InMemoryOpeningBalanceRepository } from "../repositories/opening-balance.repository";
import { InMemoryTaskRepository } from "../repositories/task.repository";
import { InMemoryTransactionRepository } from "../repositories/transaction.repository";
import { ChatService } from "../services/chat.service";
import { CycleReviewService } from "../services/cycle-review.service";
import { CycleSettlementService } from "../services/cycle-settlement.service";
import { EnvelopeService } from "../services/envelope.service";
import { GoalService } from "../services/goal.service";
import { OpeningBalanceService } from "../services/opening-balance.service";
import { TaskService } from "../services/task.service";
import { TaskStageChangeService } from "../services/task-stage-change.service";
import { TransactionService } from "../services/transaction.service";
import { App } from "./app";

afterEach(cleanup);

describe("App", () => {
  it("abre na tela Hoje", () => {
    const clock = new FixedClock("2026-11-13");
    const envelopeRepository = new InMemoryEnvelopeRepository();
    const transactions = new InMemoryTransactionRepository();
    const openingBalance = new InMemoryOpeningBalanceRepository();
    const transactionService = new TransactionService(transactions, envelopeRepository, clock);
    const finance = {
      transactionService,
      envelopeService: new EnvelopeService(envelopeRepository),
      openingBalanceService: new OpeningBalanceService(openingBalance),
    };
    const taskRepository = new InMemoryTaskRepository();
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
      generateId: () => "id-1",
    };
    const goalService = new GoalService(new InMemoryGoalRepository(), transactionService, clock);
    const services = { ...fakes, goalService };
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <ServicesProvider services={services}>
          <App />
        </ServicesProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByRole("heading", { name: "Hoje" })).not.toBeNull();
  });
});
