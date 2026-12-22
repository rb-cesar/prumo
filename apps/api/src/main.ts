import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { AccessController } from "./controllers/access.controller.ts";
import { CycleController } from "./controllers/cycle.controller.ts";
import { FinanceController } from "./controllers/finance.controller.ts";
import { GoalController } from "./controllers/goal.controller.ts";
import { HealthController } from "./controllers/health.controller.ts";
import { TaskController } from "./controllers/task.controller.ts";
import { TransactionController } from "./controllers/transaction.controller.ts";
import { readConfig } from "./infra/config.ts";
import { connectDatabase } from "./infra/database/database.ts";
import { SystemClock } from "./infra/system-clock.ts";
import { AccessKeyMapper } from "./mappers/access-key.mapper.ts";
import { CycleClosingMapper } from "./mappers/cycle-closing.mapper.ts";
import { CycleReviewMapper } from "./mappers/cycle-review.mapper.ts";
import { EnvelopeMapper } from "./mappers/envelope.mapper.ts";
import { GoalMapper } from "./mappers/goal.mapper.ts";
import { TaskMapper } from "./mappers/task.mapper.ts";
import { TransactionMapper } from "./mappers/transaction.mapper.ts";
import { PostgresAccessKeyRepository } from "./repositories/access-key.repository.ts";
import { PostgresCycleClosingRepository } from "./repositories/cycle-closing.repository.ts";
import { PostgresCycleReviewRepository } from "./repositories/cycle-review.repository.ts";
import { PostgresEnvelopeRepository } from "./repositories/envelope.repository.ts";
import { PostgresGoalRepository } from "./repositories/goal.repository.ts";
import { PostgresOpeningBalanceRepository } from "./repositories/opening-balance.repository.ts";
import { PostgresTaskRepository } from "./repositories/task.repository.ts";
import { PostgresTransactionRepository } from "./repositories/transaction.repository.ts";
import { AccessKeyService } from "./services/access-key.service.ts";
import { AgendaService } from "./services/agenda.service.ts";
import { CycleService } from "./services/cycle.service.ts";
import { CycleReviewService } from "./services/cycle-review.service.ts";
import { CycleSettlementService } from "./services/cycle-settlement.service.ts";
import { CycleTallyService } from "./services/cycle-tally.service.ts";
import { EverydayBudgetService } from "./services/everyday-budget.service.ts";
import { FinanceService } from "./services/finance.service.ts";
import { FinanceBoardService } from "./services/finance-board.service.ts";
import { GoalService } from "./services/goal.service.ts";
import { GoalListService } from "./services/goal-list.service.ts";
import { GoalProgressService } from "./services/goal-progress.service.ts";
import { LedgerService } from "./services/ledger.service.ts";
import { RequiredPaceService } from "./services/required-pace.service.ts";
import { TaskService } from "./services/task.service.ts";
import { TaskBoardService } from "./services/task-board.service.ts";
import { TaskCompletionService } from "./services/task-completion.service.ts";
import { TaskStageChangeService } from "./services/task-stage-change.service.ts";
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

const taskRepository = new PostgresTaskRepository(database, new TaskMapper());

const accessKeyService = new AccessKeyService(accessKeyRepository, clock);
const goalListService = new GoalListService(new GoalProgressService(), new RequiredPaceService());
const goalService = new GoalService(goalRepository, transactionRepository, goalListService, clock);
const ledgerService = new LedgerService();
const cycleService = new CycleService();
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
const transactionService = new TransactionService(transactionRepository, envelopeRepository, clock);

const taskBoardService = new TaskBoardService(
  cycleService,
  new CycleTallyService(),
  new AgendaService(),
);
const taskService = new TaskService(
  taskRepository,
  envelopeRepository,
  taskBoardService,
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
  new PostgresCycleClosingRepository(database, new CycleClosingMapper()),
  taskService,
  cycleService,
  clock,
);
const cycleReviewService = new CycleReviewService(
  new PostgresCycleReviewRepository(database, new CycleReviewMapper()),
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

const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`API no ar em http://localhost:${port}`);
});

/** A hospedagem avisa antes de desligar: termina os pedidos em andamento e solta o banco. */
function shutDown() {
  server.close(() => void database.end());
}
process.once("SIGINT", shutDown);
process.once("SIGTERM", shutDown);
