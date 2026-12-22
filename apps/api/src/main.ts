import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { AccessController } from "./controllers/access.controller.ts";
import { ChatController } from "./controllers/chat.controller.ts";
import { FinanceController } from "./controllers/finance.controller.ts";
import { HealthController } from "./controllers/health.controller.ts";
import { MilestoneController } from "./controllers/milestone.controller.ts";
import { TaskController } from "./controllers/task.controller.ts";
import { createPlanDrafter } from "./infra/chat-engines/create-plan-drafter.ts";
import { readConfig } from "./infra/config.ts";
import { connectDatabase } from "./infra/database/database.ts";
import { SystemClock } from "./infra/system-clock.ts";
import { AccessKeyMapper } from "./mappers/access-key.mapper.ts";
import { ChatRequestMapper } from "./mappers/chat-request.mapper.ts";
import { EnvelopeMapper } from "./mappers/envelope.mapper.ts";
import { MilestoneMapper } from "./mappers/milestone.mapper.ts";
import { TaskMapper } from "./mappers/task.mapper.ts";
import { TaskEventMapper } from "./mappers/task-event.mapper.ts";
import { PostgresAccessKeyRepository } from "./repositories/access-key.repository.ts";
import { PostgresChatRequestRepository } from "./repositories/chat-request.repository.ts";
import { PostgresEnvelopeRepository } from "./repositories/envelope.repository.ts";
import { PostgresMilestoneRepository } from "./repositories/milestone.repository.ts";
import { PostgresOpeningBalanceRepository } from "./repositories/opening-balance.repository.ts";
import { PostgresTaskRepository } from "./repositories/task.repository.ts";
import { AccessKeyService } from "./services/access-key.service.ts";
import { CardAlertsService } from "./services/card-alerts.service.ts";
import { ChatService } from "./services/chat.service.ts";
import { ChatPlanService } from "./services/chat-plan.service.ts";
import { DueMomentService } from "./services/due-moment.service.ts";
import { EverydayBudgetService } from "./services/everyday-budget.service.ts";
import { ExpensePlanService } from "./services/expense-plan.service.ts";
import { FinanceService } from "./services/finance.service.ts";
import { FinanceBoardService } from "./services/finance-board.service.ts";
import { LedgerService } from "./services/ledger.service.ts";
import { MilestoneService } from "./services/milestone.service.ts";
import { MilestoneListService } from "./services/milestone-list.service.ts";
import { PhraseService } from "./services/phrase.service.ts";
import { TaskService } from "./services/task.service.ts";
import { TaskListService } from "./services/task-list.service.ts";
import { TaskPlanService } from "./services/task-plan.service.ts";

const config = readConfig(process.env);
const clock = new SystemClock(config.timeZone);
const database = connectDatabase(config.databaseUrl);

const accessKeyRepository = new PostgresAccessKeyRepository(database, new AccessKeyMapper());
const envelopeRepository = new PostgresEnvelopeRepository(database, new EnvelopeMapper());
const openingBalanceRepository = new PostgresOpeningBalanceRepository(database);
const milestoneRepository = new PostgresMilestoneRepository(database, new MilestoneMapper());
const taskRepository = new PostgresTaskRepository(
  database,
  new TaskMapper(),
  new TaskEventMapper(),
);

const accessKeyService = new AccessKeyService(accessKeyRepository, clock);
const ledgerService = new LedgerService();
const financeService = new FinanceService(
  envelopeRepository,
  taskRepository,
  openingBalanceRepository,
  new FinanceBoardService(ledgerService, new EverydayBudgetService(ledgerService)),
  clock,
);
const taskService = new TaskService(
  taskRepository,
  milestoneRepository,
  envelopeRepository,
  new TaskListService(),
  clock,
);
const milestoneService = new MilestoneService(
  milestoneRepository,
  taskRepository,
  new MilestoneListService(),
  clock,
);

const phraseService = new PhraseService();
const expensePlanService = new ExpensePlanService(
  new CardAlertsService(ledgerService),
  phraseService,
);
const taskPlanService = new TaskPlanService(new DueMomentService());
const chatService = new ChatService({
  chatRequestRepository: new PostgresChatRequestRepository(database, new ChatRequestMapper()),
  envelopeRepository,
  taskRepository,
  openingBalanceRepository,
  planDrafter: createPlanDrafter(config.ai),
  engine: config.ai === null ? "rules" : "trained-model",
  chatPlanService: new ChatPlanService(phraseService, expensePlanService, taskPlanService, () =>
    crypto.randomUUID(),
  ),
  expensePlanService,
  taskPlanService,
  ledgerService,
  taskService,
  clock,
});

const app = createApp({
  accessKeyService,
  healthController: new HealthController(),
  accessController: new AccessController(),
  financeController: new FinanceController(financeService),
  taskController: new TaskController(taskService),
  milestoneController: new MilestoneController(milestoneService),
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
