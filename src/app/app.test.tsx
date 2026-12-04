import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createAppActions } from "../actions/app-actions";
import { ServicesProvider } from "../controllers/_controller.context";
import { FakePlanDrafter } from "../infra/chat-engines/fake-plan-drafter";
import { FixedClock } from "../infra/fixed-clock";
import { createFakeChatRequestsRepository } from "../repositories/chat-requests";
import { createFakeCyclesRepository } from "../repositories/cycles";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository";
import { InMemoryGoalRepository } from "../repositories/goal.repository";
import { InMemoryOpeningBalanceRepository } from "../repositories/opening-balance.repository";
import { createFakeTasksRepository } from "../repositories/tasks";
import { InMemoryTransactionRepository } from "../repositories/transaction.repository";
import { EnvelopeService } from "../services/envelope.service";
import { GoalService } from "../services/goal.service";
import { OpeningBalanceService } from "../services/opening-balance.service";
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
    const fakes = {
      cycles: createFakeCyclesRepository(),
      chatRequests: createFakeChatRequestsRepository(),
      planDrafter: new FakePlanDrafter(),
      tasks: createFakeTasksRepository(),
      ...finance,
      clock,
      generateId: () => "id-1",
    };
    const goalService = new GoalService(new InMemoryGoalRepository(), transactionService, clock);
    const services = { ...fakes, actions: createAppActions(fakes), goalService };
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
