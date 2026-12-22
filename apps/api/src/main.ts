import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { AccessController } from "./controllers/access.controller.ts";
import { ChatController } from "./controllers/chat.controller.ts";
import { CycleController } from "./controllers/cycle.controller.ts";
import { FinanceController } from "./controllers/finance.controller.ts";
import { GoalController } from "./controllers/goal.controller.ts";
import { HealthController } from "./controllers/health.controller.ts";
import { HistoryController } from "./controllers/history.controller.ts";
import { TaskController } from "./controllers/task.controller.ts";
import { TransactionController } from "./controllers/transaction.controller.ts";
import { createPlanDrafter } from "./infra/chat-engines/create-plan-drafter.ts";
import { readConfig } from "./infra/config.ts";
import { connectDatabase } from "./infra/database/database.ts";
import { SystemClock } from "./infra/system-clock.ts";
import { AccessKeyMapper } from "./mappers/access-key.mapper.ts";
import { ChatRequestMapper } from "./mappers/chat-request.mapper.ts";
import { CycleClosingMapper } from "./mappers/cycle-closing.mapper.ts";
import { CycleReviewMapper } from "./mappers/cycle-review.mapper.ts";
import { EnvelopeMapper } from "./mappers/envelope.mapper.ts";
import { GoalMapper } from "./mappers/goal.mapper.ts";
import { TaskMapper } from "./mappers/task.mapper.ts";
import { TransactionMapper } from "./mappers/transaction.mapper.ts";
import { PostgresAccessKeyRepository } from "./repositories/access-key.repository.ts";
import { PostgresChatRequestRepository } from "./repositories/chat-request.repository.ts";
import { PostgresCycleClosingRepository } from "./repositories/cycle-closing.repository.ts";
import { PostgresCycleReviewRepository } from "./repositories/cycle-review.repository.ts";
import { PostgresEnvelopeRepository } from "./repositories/envelope.repository.ts";
import { PostgresGoalRepository } from "./repositories/goal.repository.ts";
import { PostgresOpeningBalanceRepository } from "./repositories/opening-balance.repository.ts";
import { PostgresTaskRepository } from "./repositories/task.repository.ts";
import { PostgresTransactionRepository } from "./repositories/transaction.repository.ts";
import { AccessKeyService } from "./services/access-key.service.ts";
import { AgendaService } from "./services/agenda.service.ts";
import { CardAlertsService } from "./services/card-alerts.service.ts";
import { ChatService } from "./services/chat.service.ts";
import { ChatPlanService } from "./services/chat-plan.service.ts";
import { CycleService } from "./services/cycle.service.ts";
import { CycleResultsService } from "./services/cycle-results.service.ts";
import { CycleReviewService } from "./services/cycle-review.service.ts";
import { CycleSettlementService } from "./services/cycle-settlement.service.ts";
import { CycleTallyService } from "./services/cycle-tally.service.ts";
import { DueMomentService } from "./services/due-moment.service.ts";
import { EverydayBudgetService } from "./services/everyday-budget.service.ts";
import { ExpensePlanService } from "./services/expense-plan.service.ts";
import { FinanceService } from "./services/finance.service.ts";
import { FinanceBoardService } from "./services/finance-board.service.ts";
import { GoalService } from "./services/goal.service.ts";
import { GoalListService } from "./services/goal-list.service.ts";
import { GoalProgressService } from "./services/goal-progress.service.ts";
import { HistoryService } from "./services/history.service.ts";
import { HistoryBoardService } from "./services/history-board.service.ts";
import { HistoryEventsService } from "./services/history-events.service.ts";
import { LedgerService } from "./services/ledger.service.ts";
import { MonthResultsService } from "./services/month-results.service.ts";
import { PhraseService } from "./services/phrase.service.ts";
import { RequiredPaceService } from "./services/required-pace.service.ts";
import { TaskService } from "./services/task.service.ts";
import { TaskBoardService } from "./services/task-board.service.ts";
import { TaskCompletionService } from "./services/task-completion.service.ts";
import { TaskPlanService } from "./services/task-plan.service.ts";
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
const weeklyPlanService = new WeeklyPlanService(ledgerService, cycleService);
const financeBoardService = new FinanceBoardService(
  ledgerService,
  new EverydayBudgetService(ledgerService),
  weeklyPlanService,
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

const cycleClosingRepository = new PostgresCycleClosingRepository(
  database,
  new CycleClosingMapper(),
);
const cycleReviewRepository = new PostgresCycleReviewRepository(database, new CycleReviewMapper());

const cycleSettlementService = new CycleSettlementService(
  taskRepository,
  cycleClosingRepository,
  taskService,
  cycleService,
  clock,
);
const cycleReviewService = new CycleReviewService(cycleReviewRepository, cycleService, clock);

const historyService = new HistoryService(
  taskRepository,
  transactionRepository,
  envelopeRepository,
  cycleClosingRepository,
  cycleReviewRepository,
  new HistoryBoardService(
    new MonthResultsService(ledgerService),
    new CycleResultsService(cycleService, new CycleTallyService(), weeklyPlanService),
    new HistoryEventsService(),
    weeklyPlanService,
    cycleService,
  ),
  clock,
);

const phraseService = new PhraseService();
const expensePlanService = new ExpensePlanService(
  new CardAlertsService(ledgerService),
  phraseService,
);
const taskPlanService = new TaskPlanService(
  cycleService,
  new DueMomentService(cycleService),
  new AgendaService(),
);
const chatService = new ChatService({
  chatRequestRepository: new PostgresChatRequestRepository(database, new ChatRequestMapper()),
  envelopeRepository,
  transactionRepository,
  openingBalanceRepository,
  planDrafter: createPlanDrafter(config.ai),
  engine: config.ai === null ? "rules" : "trained-model",
  chatPlanService: new ChatPlanService(phraseService, expensePlanService, taskPlanService, () =>
    crypto.randomUUID(),
  ),
  expensePlanService,
  taskPlanService,
  transactionService,
  taskService,
  clock,
});

const app = createApp({
  accessKeyService,
  healthController: new HealthController(),
  accessController: new AccessController(),
  goalController: new GoalController(goalService),
  financeController: new FinanceController(financeService),
  transactionController: new TransactionController(transactionService),
  taskController: new TaskController(taskService, taskStageChangeService),
  cycleController: new CycleController(cycleSettlementService, cycleReviewService),
  historyController: new HistoryController(historyService),
  chatController: new ChatController(chatService),
});

const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`API no ar em http://localhost:${port}`);
});

/** Termina os pedidos em andamento antes de fechar o banco. */
function shutDown() {
  server.close(() => void database.end());
}
process.once("SIGINT", shutDown);
process.once("SIGTERM", shutDown);
