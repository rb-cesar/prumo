import { createApp } from "../app.ts";
import { AccessController } from "../controllers/access.controller.ts";
import { ChatController } from "../controllers/chat.controller.ts";
import { FinanceController } from "../controllers/finance.controller.ts";
import { HealthController } from "../controllers/health.controller.ts";
import { MilestoneController } from "../controllers/milestone.controller.ts";
import { TaskController } from "../controllers/task.controller.ts";
import { createPlanDrafter } from "../infra/chat-engines/create-plan-drafter.ts";
import { InMemoryAccessKeyRepository } from "../repositories/access-key.repository.ts";
import { InMemoryChatRequestRepository } from "../repositories/chat-request.repository.ts";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository.ts";
import { InMemoryMilestoneRepository } from "../repositories/milestone.repository.ts";
import { InMemoryOpeningBalanceRepository } from "../repositories/opening-balance.repository.ts";
import { InMemoryTaskRepository } from "../repositories/task.repository.ts";
import { AccessKeyService } from "../services/access-key.service.ts";
import { CardAlertsService } from "../services/card-alerts.service.ts";
import { ChatService } from "../services/chat.service.ts";
import { ChatPlanService } from "../services/chat-plan.service.ts";
import { DueMomentService } from "../services/due-moment.service.ts";
import { EverydayBudgetService } from "../services/everyday-budget.service.ts";
import { ExpensePlanService } from "../services/expense-plan.service.ts";
import { FinanceService } from "../services/finance.service.ts";
import { FinanceBoardService } from "../services/finance-board.service.ts";
import { LedgerService } from "../services/ledger.service.ts";
import { MilestoneService } from "../services/milestone.service.ts";
import { MilestoneListService } from "../services/milestone-list.service.ts";
import { PhraseService } from "../services/phrase.service.ts";
import { TaskService } from "../services/task.service.ts";
import { TaskListService } from "../services/task-list.service.ts";
import { TaskPlanService } from "../services/task-plan.service.ts";
import { groceries, housing, leisure } from "./finances.ts";
import { FixedClock, today } from "./fixed-clock.ts";

export async function createTestApp() {
  const clock = new FixedClock(today);
  const accessKeyService = new AccessKeyService(new InMemoryAccessKeyRepository(), clock);
  const taskRepository = new InMemoryTaskRepository();
  const milestoneRepository = new InMemoryMilestoneRepository();
  const envelopeRepository = new InMemoryEnvelopeRepository([housing, groceries, leisure]);
  const openingBalanceRepository = new InMemoryOpeningBalanceRepository();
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
    chatRequestRepository: new InMemoryChatRequestRepository(),
    envelopeRepository,
    taskRepository,
    openingBalanceRepository,
    planDrafter: createPlanDrafter(null),
    engine: "rules",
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
  const key = await accessKeyService.create("Celular");
  return { app, accessKeyService, key };
}
