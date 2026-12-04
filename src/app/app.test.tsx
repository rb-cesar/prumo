import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createAppActions } from "../actions/app-actions";
import { ServicesProvider } from "../controllers/_controller.context";
import { FakePlanDrafter } from "../infra/chat-engines/fake-plan-drafter";
import { FixedClock } from "../infra/fixed-clock";
import { createFakeChatRequestsRepository } from "../repositories/chat-requests";
import { createFakeCyclesRepository } from "../repositories/cycles";
import { createFakeGoalsRepository } from "../repositories/goals";
import { createFakeTasksRepository } from "../repositories/tasks";
import { createFakeTransactionsRepository } from "../repositories/transactions";
import { App } from "./app";

afterEach(cleanup);

describe("App", () => {
  it("abre na tela Hoje", () => {
    const fakes = {
      cycles: createFakeCyclesRepository(),
      goals: createFakeGoalsRepository(),
      chatRequests: createFakeChatRequestsRepository(),
      planDrafter: new FakePlanDrafter(),
      tasks: createFakeTasksRepository(),
      transactions: createFakeTransactionsRepository(),
      clock: new FixedClock("2026-11-13"),
      generateId: () => "id-1",
    };
    const services = { ...fakes, actions: createAppActions(fakes) };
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
