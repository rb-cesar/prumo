import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { AccessController } from "./controllers/access.controller.ts";
import { FinanceController } from "./controllers/finance.controller.ts";
import { GoalController } from "./controllers/goal.controller.ts";
import { HealthController } from "./controllers/health.controller.ts";
import { TransactionController } from "./controllers/transaction.controller.ts";
import { readConfig } from "./infra/config.ts";
import { connectDatabase } from "./infra/database/database.ts";
import { SystemClock } from "./infra/system-clock.ts";
import { AccessKeyMapper } from "./mappers/access-key.mapper.ts";
import { EnvelopeMapper } from "./mappers/envelope.mapper.ts";
import { GoalMapper } from "./mappers/goal.mapper.ts";
import { TransactionMapper } from "./mappers/transaction.mapper.ts";
import { PostgresAccessKeyRepository } from "./repositories/access-key.repository.ts";
import { PostgresEnvelopeRepository } from "./repositories/envelope.repository.ts";
import { PostgresGoalRepository } from "./repositories/goal.repository.ts";
import { PostgresOpeningBalanceRepository } from "./repositories/opening-balance.repository.ts";
import { PostgresTransactionRepository } from "./repositories/transaction.repository.ts";
import { AccessKeyService } from "./services/access-key.service.ts";
import { CycleService } from "./services/cycle.service.ts";
import { EverydayBudgetService } from "./services/everyday-budget.service.ts";
import { FinanceService } from "./services/finance.service.ts";
import { FinanceBoardService } from "./services/finance-board.service.ts";
import { GoalService } from "./services/goal.service.ts";
import { GoalListService } from "./services/goal-list.service.ts";
import { GoalProgressService } from "./services/goal-progress.service.ts";
import { LedgerService } from "./services/ledger.service.ts";
import { RequiredPaceService } from "./services/required-pace.service.ts";
import { TransactionService } from "./services/transaction.service.ts";
import { WeeklyPlanService } from "./services/weekly-plan.service.ts";

const config = readConfig(process.env);
const clock = new SystemClock(config.timeZone);
const database = connectDatabase(config.databaseUrl);

const accessKeyRepository = new PostgresAccessKeyRepository(database, new AccessKeyMapper());
const goalRepository = new PostgresGoalRepository(database, new GoalMapper());
const transactionRepository = new PostgresTransactionRepository(database, new TransactionMapper());
const envelopeRepository = new PostgresEnvelopeRepository(database, new EnvelopeMapper());
const openingBalanceRepository = new PostgresOpeningBalanceRepository(database);

const accessKeyService = new AccessKeyService(accessKeyRepository, clock);
const goalListService = new GoalListService(new GoalProgressService(), new RequiredPaceService());
const goalService = new GoalService(goalRepository, transactionRepository, goalListService, clock);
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
const transactionService = new TransactionService(transactionRepository, envelopeRepository, clock);

const app = createApp({
  accessKeyService,
  healthController: new HealthController(),
  accessController: new AccessController(),
  goalController: new GoalController(goalService),
  financeController: new FinanceController(financeService),
  transactionController: new TransactionController(transactionService),
});

const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`API no ar em http://localhost:${port}`);
});

/** A hospedagem avisa antes de desligar: termina os pedidos em andamento e solta o banco. */
function shutDown() {
  server.close(() => void database.end());
}
process.once("SIGINT", shutDown);
process.once("SIGTERM", shutDown);
