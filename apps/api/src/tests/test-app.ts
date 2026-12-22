import { createApp } from "../app.ts";
import { AccessController } from "../controllers/access.controller.ts";
import { ChatController } from "../controllers/chat.controller.ts";
import { CycleController } from "../controllers/cycle.controller.ts";
import { FinanceController } from "../controllers/finance.controller.ts";
import { GoalController } from "../controllers/goal.controller.ts";
import { HealthController } from "../controllers/health.controller.ts";
import { HistoryController } from "../controllers/history.controller.ts";
import { TaskController } from "../controllers/task.controller.ts";
import { TransactionController } from "../controllers/transaction.controller.ts";
import { createPlanDrafter } from "../infra/chat-engines/create-plan-drafter.ts";
import { InMemoryAccessKeyRepository } from "../repositories/access-key.repository.ts";
import { InMemoryChatRequestRepository } from "../repositories/chat-request.repository.ts";
import { InMemoryCycleClosingRepository } from "../repositories/cycle-closing.repository.ts";
import { InMemoryCycleReviewRepository } from "../repositories/cycle-review.repository.ts";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository.ts";
import { InMemoryGoalRepository } from "../repositories/goal.repository.ts";
import { InMemoryOpeningBalanceRepository } from "../repositories/opening-balance.repository.ts";
import { InMemoryTaskRepository } from "../repositories/task.repository.ts";
import { InMemoryTransactionRepository } from "../repositories/transaction.repository.ts";
import { AccessKeyService } from "../services/access-key.service.ts";
import { AgendaService } from "../services/agenda.service.ts";
import { CardAlertsService } from "../services/card-alerts.service.ts";
import { ChatService } from "../services/chat.service.ts";
import { ChatPlanService } from "../services/chat-plan.service.ts";
import { CycleService } from "../services/cycle.service.ts";
import { CycleResultsService } from "../services/cycle-results.service.ts";
import { CycleReviewService } from "../services/cycle-review.service.ts";
import { CycleSettlementService } from "../services/cycle-settlement.service.ts";
import { CycleTallyService } from "../services/cycle-tally.service.ts";
import { DueMomentService } from "../services/due-moment.service.ts";
import { EverydayBudgetService } from "../services/everyday-budget.service.ts";
import { ExpensePlanService } from "../services/expense-plan.service.ts";
import { FinanceService } from "../services/finance.service.ts";
import { FinanceBoardService } from "../services/finance-board.service.ts";
import { GoalService } from "../services/goal.service.ts";
import { GoalListService } from "../services/goal-list.service.ts";
import { GoalProgressService } from "../services/goal-progress.service.ts";
import { HistoryService } from "../services/history.service.ts";
import { HistoryBoardService } from "../services/history-board.service.ts";
import { HistoryEventsService } from "../services/history-events.service.ts";
import { LedgerService } from "../services/ledger.service.ts";
import { MonthResultsService } from "../services/month-results.service.ts";
import { PhraseService } from "../services/phrase.service.ts";
import { RequiredPaceService } from "../services/required-pace.service.ts";
import { TaskService } from "../services/task.service.ts";
import { TaskBoardService } from "../services/task-board.service.ts";
import { TaskCompletionService } from "../services/task-completion.service.ts";
import { TaskPlanService } from "../services/task-plan.service.ts";
import { TaskStageChangeService } from "../services/task-stage-change.service.ts";
import { TransactionService } from "../services/transaction.service.ts";
import { WeeklyPlanService } from "../services/weekly-plan.service.ts";
import { groceries, housing, leisure } from "./finances.ts";
import { FixedClock } from "./fixed-clock.ts";
import { today } from "./goals.ts";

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
  const cycleClosingRepository = new InMemoryCycleClosingRepository();
  const cycleReviewRepository = new InMemoryCycleReviewRepository();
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
    chatRequestRepository: new InMemoryChatRequestRepository(),
    envelopeRepository,
    transactionRepository,
    openingBalanceRepository,
    planDrafter: createPlanDrafter(null),
    engine: "rules",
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
  const key = await accessKeyService.create("Celular");
  return { app, accessKeyService, key };
}
