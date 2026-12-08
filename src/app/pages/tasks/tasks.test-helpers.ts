import { renderHookWithServices } from "@/app/render-with-services.test-helpers";
import type { Services } from "@/controllers/_controller.context";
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
function createServices(tasks: TaskRepository): Partial<Services> {
  let nextId = 1;
  const clock = new FixedClock(today);
  const envelopeRepository = new InMemoryEnvelopeRepository();
  const transactionService = new TransactionService(
    new InMemoryTransactionRepository(),
    envelopeRepository,
    clock,
  );
  const taskService = new TaskService(tasks, clock);
  return {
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
}

/** Roda um hook da tela com os services e o cache que o app daria a ele. */
export function renderTasksHook<Result>(hook: () => Result, tasks: TaskRepository) {
  return renderHookWithServices(hook, createServices(tasks));
}
