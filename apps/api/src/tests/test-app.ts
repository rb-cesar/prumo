import { createApp } from "../app.ts";
import { AccessController } from "../controllers/access.controller.ts";
import { FinanceController } from "../controllers/finance.controller.ts";
import { GoalController } from "../controllers/goal.controller.ts";
import { HealthController } from "../controllers/health.controller.ts";
import { TransactionController } from "../controllers/transaction.controller.ts";
import { InMemoryAccessKeyRepository } from "../repositories/access-key.repository.ts";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository.ts";
import { InMemoryGoalRepository } from "../repositories/goal.repository.ts";
import { InMemoryOpeningBalanceRepository } from "../repositories/opening-balance.repository.ts";
import { InMemoryTransactionRepository } from "../repositories/transaction.repository.ts";
import { AccessKeyService } from "../services/access-key.service.ts";
import { CycleService } from "../services/cycle.service.ts";
import { EverydayBudgetService } from "../services/everyday-budget.service.ts";
import { FinanceService } from "../services/finance.service.ts";
import { FinanceBoardService } from "../services/finance-board.service.ts";
import { GoalService } from "../services/goal.service.ts";
import { GoalListService } from "../services/goal-list.service.ts";
import { GoalProgressService } from "../services/goal-progress.service.ts";
import { LedgerService } from "../services/ledger.service.ts";
import { RequiredPaceService } from "../services/required-pace.service.ts";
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
  const financeBoardService = new FinanceBoardService(
    ledgerService,
    new EverydayBudgetService(ledgerService),
    new WeeklyPlanService(ledgerService, new CycleService()),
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
  const app = createApp({
    accessKeyService,
    healthController: new HealthController(),
    accessController: new AccessController(),
    goalController: new GoalController(goalService),
    financeController: new FinanceController(financeService),
    transactionController: new TransactionController(transactionService),
  });
  const key = await accessKeyService.create("Celular");
  return { app, accessKeyService, key };
}
