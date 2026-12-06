import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { type Services, ServicesProvider } from "@/controllers/_controller.context";
import { FixedClock } from "@/infra/fixed-clock";
import { InMemoryCycleClosingRepository } from "@/repositories/cycle-closing.repository";
import { InMemoryEnvelopeRepository } from "@/repositories/envelope.repository";
import { InMemoryOpeningBalanceRepository } from "@/repositories/opening-balance.repository";
import type { TaskRepository } from "@/repositories/task.repository";
import { InMemoryTransactionRepository } from "@/repositories/transaction.repository";
import { CycleSettlementService } from "@/services/cycle-settlement.service";
import { EnvelopeService } from "@/services/envelope.service";
import { OpeningBalanceService } from "@/services/opening-balance.service";
import { TaskService } from "@/services/task.service";
import { TaskStageChangeService } from "@/services/task-stage-change.service";
import { TransactionService } from "@/services/transaction.service";

export const today = "2026-11-13";

/** Os services que a tela de tarefas usa, sobre um repositório de tarefas do teste. */
function createServices(tasks: TaskRepository): Services {
  let nextId = 1;
  const clock = new FixedClock(today);
  const envelopeRepository = new InMemoryEnvelopeRepository();
  const transactionService = new TransactionService(
    new InMemoryTransactionRepository(),
    envelopeRepository,
    clock,
  );
  const taskService = new TaskService(tasks, clock);
  const services = {
    cycleSettlementService: new CycleSettlementService(
      tasks,
      new InMemoryCycleClosingRepository(),
      taskService,
      clock,
    ),
    taskService,
    taskStageChangeService: new TaskStageChangeService(tasks, transactionService, clock),
    transactionService,
    envelopeService: new EnvelopeService(envelopeRepository),
    openingBalanceService: new OpeningBalanceService(new InMemoryOpeningBalanceRepository()),
    clock,
    generateId: () => `new-${nextId++}`,
  };
  // A tela de tarefas não pede os demais.
  return services as unknown as Services;
}

/** Roda um hook da tela com os services e o cache que o app daria a ele. */
export function renderTasksHook<Result>(hook: () => Result, tasks: TaskRepository) {
  const services = createServices(tasks);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(ServicesProvider, { services, children }),
    );
  return renderHook(hook, { wrapper });
}
