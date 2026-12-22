import { createApp } from "../app.ts";
import { AccessController } from "../controllers/access.controller.ts";
import { CycleController } from "../controllers/cycle.controller.ts";
import { FinanceController } from "../controllers/finance.controller.ts";
import { GoalController } from "../controllers/goal.controller.ts";
import { HealthController } from "../controllers/health.controller.ts";
import { TaskController } from "../controllers/task.controller.ts";
import { TransactionController } from "../controllers/transaction.controller.ts";
import { InMemoryAccessKeyRepository } from "../repositories/access-key.repository.ts";
import { InMemoryCycleClosingRepository } from "../repositories/cycle-closing.repository.ts";
import { InMemoryCycleReviewRepository } from "../repositories/cycle-review.repository.ts";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository.ts";
import { InMemoryGoalRepository } from "../repositories/goal.repository.ts";
import { InMemoryOpeningBalanceRepository } from "../repositories/opening-balance.repository.ts";
import { InMemoryTaskRepository } from "../repositories/task.repository.ts";
import { InMemoryTransactionRepository } from "../repositories/transaction.repository.ts";
import { AccessKeyService } from "../services/access-key.service.ts";
import { AgendaService } from "../services/agenda.service.ts";
import { CycleService } from "../services/cycle.service.ts";
import { CycleReviewService } from "../services/cycle-review.service.ts";
import { CycleSettlementService } from "../services/cycle-settlement.service.ts";
import { CycleTallyService } from "../services/cycle-tally.service.ts";
import { EverydayBudgetService } from "../services/everyday-budget.service.ts";
import { FinanceService } from "../services/finance.service.ts";
import { FinanceBoardService } from "../services/finance-board.service.ts";
import { GoalService } from "../services/goal.service.ts";
import { GoalListService } from "../services/goal-list.service.ts";
import { GoalProgressService } from "../services/goal-progress.service.ts";
import { LedgerService } from "../services/ledger.service.ts";
import { RequiredPaceService } from "../services/required-pace.service.ts";
import { TaskService } from "../services/task.service.ts";
import { TaskBoardService } from "../services/task-board.service.ts";
import { TaskCompletionService } from "../services/task-completion.service.ts";
import { TaskStageChangeService } from "../services/task-stage-change.service.ts";
import { TransactionService } from "../services/transaction.service.ts";
import { WeeklyPlanService } from "../services/weekly-plan.service.ts";
import { groceries, housing, leisure } from "./finances.ts";
import { FixedClock } from "./fixed-clock.ts";
import { today } from "./goals.ts";

/** A API inteira, com os dados na memória, o relógio parado e uma chave criada. */
export async function createTestApp() {
  const clock = new FixedClock(today);
  const accessKeyService = new AccessKeyService(new InMemoryAccessKeyRepository(), clock);
  const transactionRepository = new InMemoryTransactionRepository();
  const envelopeRepository = new InMemoryEnvelopeRepository([housing, groceries, leisure]);
  const openingBalanceRepository = new InMemoryOpeningBalanceRepository();
  const goalService = new GoalService(
    new InMemoryGoalRepository(),
    transactionRepository,
    new GoalListService(new GoalProgressService(), new RequiredPaceService()),
    clock,
  );
  const ledgerService = new LedgerService();
  const cycleService = new CycleService();
  const taskRepository = new InMemoryTaskRepository();
  const financeBoardService = new FinanceBoardService(
    ledgerService,
    new EverydayBudgetService(ledgerService),
    new WeeklyPlanService(ledgerService, cycleService),
  );
  const financeService = new FinanceService(
    envelopeRepository,
    transactionRepository,
    openingBalanceRepository,
    financeBoardService,
    clock,
  );
  const transactionService = new TransactionService(
    transactionRepository,
    envelopeRepository,
    clock,
  );
  const taskService = new TaskService(
    taskRepository,
    envelopeRepository,
    new TaskBoardService(cycleService, new CycleTallyService(), new AgendaService()),
    cycleService,
    clock,
  );
  const taskStageChangeService = new TaskStageChangeService(
    taskRepository,
    transactionRepository,
    envelopeRepository,
    openingBalanceRepository,
    new TaskCompletionService(ledgerService),
    clock,
  );
  const cycleSettlementService = new CycleSettlementService(
    taskRepository,
    new InMemoryCycleClosingRepository(),
    taskService,
    cycleService,
    clock,
  );
  const cycleReviewService = new CycleReviewService(
    new InMemoryCycleReviewRepository(),
    cycleService,
    clock,
  );
  const app = createApp({
    accessKeyService,
    healthController: new HealthController(),
    accessController: new AccessController(),
    goalController: new GoalController(goalService),
    financeController: new FinanceController(financeService),
    transactionController: new TransactionController(transactionService),
    taskController: new TaskController(taskService, taskStageChangeService),
    cycleController: new CycleController(cycleSettlementService, cycleReviewService),
  });
  const key = await accessKeyService.create("Celular");
  return { app, accessKeyService, key };
}
