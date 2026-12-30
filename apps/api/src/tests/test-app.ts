import { createApp } from "../app.ts";
import { AccessController } from "../controllers/access.controller.ts";
import { ActivityController } from "../controllers/activity.controller.ts";
import { ChatController } from "../controllers/chat.controller.ts";
import { ConnectionController } from "../controllers/connection.controller.ts";
import { FinanceController } from "../controllers/finance.controller.ts";
import { FlowController } from "../controllers/flow.controller.ts";
import { GitHubConnectionController } from "../controllers/github-connection.controller.ts";
import { HealthController } from "../controllers/health.controller.ts";
import { MilestoneController } from "../controllers/milestone.controller.ts";
import { ProfileController } from "../controllers/profile.controller.ts";
import { RoutineController } from "../controllers/routine.controller.ts";
import { TaskController } from "../controllers/task.controller.ts";
import { VoiceController } from "../controllers/voice.controller.ts";
import { createPlanDrafter } from "../infra/chat-engines/create-plan-drafter.ts";
import type { PhraseInterpreter } from "../infra/chat-engines/phrase-interpreter.ts";
import type { GoogleCalendarApi } from "../infra/google/google-calendar-api.ts";
import type { GoogleDriveApi } from "../infra/google/google-drive-api.ts";
import type { GoogleMailApi } from "../infra/google/google-mail-api.ts";
import { WorkerScriptSandbox } from "../infra/script-sandbox/worker-script-sandbox.ts";
import { TaskEventMapper } from "../mappers/task-event.mapper.ts";
import { InMemoryAccessKeyRepository } from "../repositories/access-key.repository.ts";
import { InMemoryCalendarLinkRepository } from "../repositories/calendar-link.repository.ts";
import { InMemoryChatRequestRepository } from "../repositories/chat-request.repository.ts";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository.ts";
import { InMemoryEventRepository } from "../repositories/event.repository.ts";
import { InMemoryFlowRepository } from "../repositories/flow.repository.ts";
import { InMemoryFlowNoticeRepository } from "../repositories/flow-notice.repository.ts";
import { InMemoryFlowRunRepository } from "../repositories/flow-run.repository.ts";
import { InMemoryGitHubConnectionRepository } from "../repositories/github-connection.repository.ts";
import { InMemoryGitHubWriteRepository } from "../repositories/github-write.repository.ts";
import { InMemoryGoogleConnectionRepository } from "../repositories/google-connection.repository.ts";
import { InMemoryMilestoneRepository } from "../repositories/milestone.repository.ts";
import { InMemoryOpeningBalanceRepository } from "../repositories/opening-balance.repository.ts";
import { InMemoryProfileRepository } from "../repositories/profile.repository.ts";
import { InMemoryRoutineRepository } from "../repositories/routine.repository.ts";
import { InMemoryTaskRepository } from "../repositories/task.repository.ts";
import { AccessKeyService } from "../services/access-key.service.ts";
import { ActivityService } from "../services/activity.service.ts";
import { AutomationService } from "../services/automation.service.ts";
import { CalendarService } from "../services/calendar.service.ts";
import { CalendarConnectionService } from "../services/calendar-connection.service.ts";
import { CardAlertsService } from "../services/card-alerts.service.ts";
import { ChatService } from "../services/chat.service.ts";
import { ChatPlanService } from "../services/chat-plan.service.ts";
import { DueMomentService } from "../services/due-moment.service.ts";
import { EverydayBudgetService } from "../services/everyday-budget.service.ts";
import { ExpensePlanService } from "../services/expense-plan.service.ts";
import { FinanceService } from "../services/finance.service.ts";
import { FinanceBoardService } from "../services/finance-board.service.ts";
import { FlowService } from "../services/flow.service.ts";
import { FlowHistoryService } from "../services/flow-history.service.ts";
import { FlowMilestoneService } from "../services/flow-milestone.service.ts";
import { FlowNoticeService } from "../services/flow-notice.service.ts";
import { FlowPlanService } from "../services/flow-plan.service.ts";
import { FlowTaskService } from "../services/flow-task.service.ts";
import { GitHubService } from "../services/github.service.ts";
import { GitHubConnectionService } from "../services/github-connection.service.ts";
import { GmailService } from "../services/gmail.service.ts";
import { GoogleAccessService } from "../services/google-access.service.ts";
import { GoogleFilesService } from "../services/google-files.service.ts";
import { LedgerService } from "../services/ledger.service.ts";
import { MilestoneService } from "../services/milestone.service.ts";
import { MilestoneListService } from "../services/milestone-list.service.ts";
import { PhraseService } from "../services/phrase.service.ts";
import { PlanBuilderService } from "../services/plan-builder.service.ts";
import { ProfileService } from "../services/profile.service.ts";
import { AutomationsItem } from "../services/routine/automations.item.ts";
import { DueTasksItem } from "../services/routine/due-tasks.item.ts";
import { RoutineService } from "../services/routine.service.ts";
import { TaskService } from "../services/task.service.ts";
import { TaskListService } from "../services/task-list.service.ts";
import { TaskPlanService } from "../services/task-plan.service.ts";
import { TranscriptionService } from "../services/transcription.service.ts";
import { FakeGitHub } from "./fake-github.ts";
import { groceries, housing, leisure } from "./finances.ts";
import { FixedClock, today } from "./fixed-clock.ts";

import { NO_AGENDA } from "./tasks.ts";
export async function createTestApp(
  phraseInterpreter: PhraseInterpreter | null = null,
  google: GoogleCalendarApi | null = null,
  drive: GoogleDriveApi | null = null,
  mail: GoogleMailApi | null = null,
) {
  const clock = new FixedClock(today);
  const accessKeyService = new AccessKeyService(new InMemoryAccessKeyRepository(), clock);
  const eventRepository = new InMemoryEventRepository();
  const taskRepository = new InMemoryTaskRepository(eventRepository);
  const milestoneRepository = new InMemoryMilestoneRepository(eventRepository);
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
    eventRepository,
    new TaskEventMapper(),
    NO_AGENDA,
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
    milestoneRepository,
    chatRequestRepository: new InMemoryChatRequestRepository(),
    envelopeRepository,
    taskRepository,
    openingBalanceRepository,
    planDrafter: createPlanDrafter(null),
    engine: "rules",
    phraseInterpreter,
    chatPlanService: new ChatPlanService(phraseService, expensePlanService, taskPlanService, () =>
      crypto.randomUUID(),
    ),
    expensePlanService,
    taskPlanService,
    ledgerService,
    taskService,
    clock,
  });

  const flowRepository = new InMemoryFlowRepository();
  const flowRunRepository = new InMemoryFlowRunRepository();
  const calendarLinkRepository = new InMemoryCalendarLinkRepository();
  const connectionRepository = new InMemoryGoogleConnectionRepository();
  const connectionService = new CalendarConnectionService(connectionRepository, google, clock);
  const filesService = new GoogleFilesService(connectionService, drive);
  const mailService = new GmailService({ connectionService, connectionRepository, mail, clock });
  const gitHubConnectionRepository = new InMemoryGitHubConnectionRepository();
  const gitHubConnectionService = new GitHubConnectionService(
    gitHubConnectionRepository,
    new FakeGitHub(),
  );
  const flowTaskService = new FlowTaskService(
    taskService,
    taskRepository,
    milestoneRepository,
    calendarLinkRepository,
    clock,
  );
  const flowNoticeService = new FlowNoticeService(new InMemoryFlowNoticeRepository());
  const scripts = new WorkerScriptSandbox();
  const automationService = new AutomationService({
    flowRepository,
    flowRunRepository,
    eventStore: eventRepository,
    flowTaskService,
    notices: flowNoticeService,
    milestones: new FlowMilestoneService(milestoneService),
    calendar: new CalendarService({
      connectionService,
      connectionRepository,
      linkRepository: calendarLinkRepository,
      clock,
    }),
    github: new GitHubService({
      connectionService: gitHubConnectionService,
      connectionRepository: gitHubConnectionRepository,
      writeRepository: new InMemoryGitHubWriteRepository(),
      clock,
    }),
    files: filesService,
    email: mailService,
    scripts,
    clock,
  });
  const flowService = new FlowService(
    flowRepository,
    automationService,
    scripts,
    clock,
    automationService.tools,
  );
  const planBuilder = new PlanBuilderService({
    connectionService,
    filesService,
    gitHubConnectionService,
    taskService,
    milestoneService,
  });
  const flowController = new FlowController({
    flowService,
    flowPlanService: new FlowPlanService(planBuilder, flowService),
    flowHistoryService: new FlowHistoryService(flowRunRepository, clock),
    flowNoticeService,
    automationService,
  });

  const routineService = new RoutineService(
    new InMemoryRoutineRepository(),
    [new AutomationsItem(automationService), new DueTasksItem(taskRepository, clock)],
    clock,
  );

  const app = createApp({
    accessKeyService,
    automationService,
    healthController: new HealthController(),
    accessController: new AccessController(),
    activityController: new ActivityController(new ActivityService(eventRepository, clock)),
    financeController: new FinanceController(financeService),
    taskController: new TaskController(taskService),
    profileController: new ProfileController(new ProfileService(new InMemoryProfileRepository())),
    milestoneController: new MilestoneController(milestoneService),
    chatController: new ChatController(chatService),
    flowController,
    routineController: new RoutineController(routineService),
    connectionController: new ConnectionController(
      connectionService,
      filesService,
      new GoogleAccessService(connectionService, null),
    ),
    gitHubConnectionController: new GitHubConnectionController(gitHubConnectionService),
    voiceController: new VoiceController(new TranscriptionService(null)),
  });
  const key = await accessKeyService.create("Celular");
  return {
    app,
    accessKeyService,
    automationService,
    taskService,
    milestoneService,
    planBuilder,
    key,
  };
}
