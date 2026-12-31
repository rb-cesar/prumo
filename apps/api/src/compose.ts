import type { ScriptSandbox } from "trama-engine";
import { createApp } from "./app.ts";
import { AccessController } from "./controllers/access.controller.ts";
import { ActivityController } from "./controllers/activity.controller.ts";
import { ChatController } from "./controllers/chat.controller.ts";
import { ConnectionController } from "./controllers/connection.controller.ts";
import { FinanceController } from "./controllers/finance.controller.ts";
import { FlowController } from "./controllers/flow.controller.ts";
import { GitHubConnectionController } from "./controllers/github-connection.controller.ts";
import { HealthController } from "./controllers/health.controller.ts";
import { MilestoneController } from "./controllers/milestone.controller.ts";
import { ProfileController } from "./controllers/profile.controller.ts";
import { RoutineController } from "./controllers/routine.controller.ts";
import { TaskController } from "./controllers/task.controller.ts";
import { VoiceController } from "./controllers/voice.controller.ts";
import type { AiSettings } from "./infra/chat-engines/create-plan-drafter.ts";
import { createPlanDrafter } from "./infra/chat-engines/create-plan-drafter.ts";
import type { PhraseInterpreter } from "./infra/chat-engines/phrase-interpreter.ts";
import type { Clock } from "./infra/clock.ts";
import type { Database } from "./infra/database/database.ts";
import { type GitHubApi, HttpGitHubApi } from "./infra/github/github-api.ts";
import { type GoogleSettings, HttpGoogleCalendarApi } from "./infra/google/google-calendar-api.ts";
import { HttpGoogleDriveApi } from "./infra/google/google-drive-api.ts";
import { HttpGoogleMailApi } from "./infra/google/google-mail-api.ts";
import type { SpeechTranscriber } from "./infra/speech/speech-transcriber.ts";
import { AccessKeyMapper } from "./mappers/access-key.mapper.ts";
import { ChatRequestMapper } from "./mappers/chat-request.mapper.ts";
import { EnvelopeMapper } from "./mappers/envelope.mapper.ts";
import { EventMapper } from "./mappers/event.mapper.ts";
import { FlowMapper } from "./mappers/flow.mapper.ts";
import { FlowNoticeMapper } from "./mappers/flow-notice.mapper.ts";
import { FlowRunMapper } from "./mappers/flow-run.mapper.ts";
import { FlowStepMapper } from "./mappers/flow-step.mapper.ts";
import { MilestoneMapper } from "./mappers/milestone.mapper.ts";
import { TaskMapper } from "./mappers/task.mapper.ts";
import { TaskEventMapper } from "./mappers/task-event.mapper.ts";
import { PostgresAccessKeyRepository } from "./repositories/access-key.repository.ts";
import { PostgresCalendarLinkRepository } from "./repositories/calendar-link.repository.ts";
import { PostgresChatRequestRepository } from "./repositories/chat-request.repository.ts";
import { PostgresEnvelopeRepository } from "./repositories/envelope.repository.ts";
import { PostgresEventRepository } from "./repositories/event.repository.ts";
import { PostgresFlowRepository } from "./repositories/flow.repository.ts";
import { PostgresFlowNoticeRepository } from "./repositories/flow-notice.repository.ts";
import { PostgresFlowRunRepository } from "./repositories/flow-run.repository.ts";
import { PostgresGitHubConnectionRepository } from "./repositories/github-connection.repository.ts";
import { PostgresGitHubWriteRepository } from "./repositories/github-write.repository.ts";
import { PostgresGoogleConnectionRepository } from "./repositories/google-connection.repository.ts";
import { PostgresMilestoneRepository } from "./repositories/milestone.repository.ts";
import { PostgresOpeningBalanceRepository } from "./repositories/opening-balance.repository.ts";
import { PostgresProfileRepository } from "./repositories/profile.repository.ts";
import { PostgresRoutineRepository } from "./repositories/routine.repository.ts";
import { PostgresTaskRepository } from "./repositories/task.repository.ts";
import { AccessKeyService } from "./services/access-key.service.ts";
import { ActivityService } from "./services/activity.service.ts";
import { AutomationService } from "./services/automation.service.ts";
import { CalendarService } from "./services/calendar.service.ts";
import { CalendarConnectionService } from "./services/calendar-connection.service.ts";
import { CardAlertsService } from "./services/card-alerts.service.ts";
import { ChatService } from "./services/chat.service.ts";
import { ChatPlanService } from "./services/chat-plan.service.ts";
import { DueMomentService } from "./services/due-moment.service.ts";
import { EverydayBudgetService } from "./services/everyday-budget.service.ts";
import { ExpensePlanService } from "./services/expense-plan.service.ts";
import { FinanceService } from "./services/finance.service.ts";
import { FinanceBoardService } from "./services/finance-board.service.ts";
import { FlowService } from "./services/flow.service.ts";
import { FlowHistoryService } from "./services/flow-history.service.ts";
import { FlowMilestoneService } from "./services/flow-milestone.service.ts";
import { FlowNoticeService } from "./services/flow-notice.service.ts";
import { FlowPlanService } from "./services/flow-plan.service.ts";
import { FlowTaskService } from "./services/flow-task.service.ts";
import { GitHubService } from "./services/github.service.ts";
import { GitHubConnectionService } from "./services/github-connection.service.ts";
import { GmailService } from "./services/gmail.service.ts";
import { GoogleAccessService } from "./services/google-access.service.ts";
import { GoogleFilesService } from "./services/google-files.service.ts";
import { LedgerService } from "./services/ledger.service.ts";
import { MilestoneService } from "./services/milestone.service.ts";
import { MilestoneListService } from "./services/milestone-list.service.ts";
import { type ChatInbox, NewsService } from "./services/news.service.ts";
import { PhraseService } from "./services/phrase.service.ts";
import { PlanBuilderService } from "./services/plan-builder.service.ts";
import { ProfileService } from "./services/profile.service.ts";
import { AgendaChangesItem } from "./services/routine/agenda-changes.item.ts";
import { AutomationsItem } from "./services/routine/automations.item.ts";
import { DueTasksItem } from "./services/routine/due-tasks.item.ts";
import { type MailSummarizer, NewEmailsItem } from "./services/routine/new-emails.item.ts";
import { RoutineService } from "./services/routine.service.ts";
import { TaskService } from "./services/task.service.ts";
import { type TaskAgenda, TaskAgendaService } from "./services/task-agenda.service.ts";
import { TaskListService } from "./services/task-list.service.ts";
import { TaskPlanService } from "./services/task-plan.service.ts";
import { TranscriptionService } from "./services/transcription.service.ts";

export type Pieces = {
  database: Database;
  clock: Clock;
  /** `null`: o chat usa só as regras. */
  ai: AiSettings | null;
  /** A IA hospedada que entende a frase (criar, achar, mudar); `null` deixa isso com `ai` e as regras. */
  interpreter: PhraseInterpreter | null;
  scripts: ScriptSandbox;
  /** `null`: não há transcrição de voz neste lugar. */
  transcriber: SpeechTranscriber | null;
  /** `null`: faltam as credenciais do Google, e a agenda fica indisponível. */
  google: GoogleSettings | null;
  /** Só os testes trocam: a chave do GitHub é a pessoa que cola no app. */
  github?: GitHubApi;
  /** `null`: o resumo dos e-mails é a lista de remetente e assunto. */
  summarizer: MailSummarizer | null;
  /** `null`: não há conversa neste lugar, e nada é avisado nela. */
  inbox: ChatInbox | null;
};

/** As tarefas e os milestones: o que a API e a Yuna têm em comum. */
export function composeCore(database: Database, clock: Clock, agenda: TaskAgenda) {
  const accessKeyRepository = new PostgresAccessKeyRepository(database, new AccessKeyMapper());
  const envelopeRepository = new PostgresEnvelopeRepository(database, new EnvelopeMapper());
  const openingBalanceRepository = new PostgresOpeningBalanceRepository(database);
  const eventRepository = new PostgresEventRepository(database, new EventMapper());
  const milestoneRepository = new PostgresMilestoneRepository(
    database,
    new MilestoneMapper(),
    eventRepository,
  );
  const taskRepository = new PostgresTaskRepository(database, new TaskMapper(), eventRepository);

  const profileService = new ProfileService(new PostgresProfileRepository(database));
  const accessKeyService = new AccessKeyService(accessKeyRepository, clock);
  const ledgerService = new LedgerService();
  const taskService = new TaskService(
    taskRepository,
    milestoneRepository,
    envelopeRepository,
    new TaskListService(),
    clock,
    eventRepository,
    new TaskEventMapper(),
    agenda,
  );
  const milestoneService = new MilestoneService(
    milestoneRepository,
    taskRepository,
    new MilestoneListService(),
    clock,
  );

  return {
    profileService,
    accessKeyService,
    taskService,
    milestoneService,
    ledgerService,
    envelopeRepository,
    openingBalanceRepository,
    eventRepository,
    milestoneRepository,
    taskRepository,
  };
}

/** As contas ligadas: Google (agenda e arquivos) e GitHub. */
export function composeConnections(
  database: Database,
  clock: Clock,
  google: GoogleSettings | null,
  github: GitHubApi = new HttpGitHubApi(),
) {
  const connectionRepository = new PostgresGoogleConnectionRepository(database);
  const calendarApi = google === null ? null : new HttpGoogleCalendarApi(google);
  const connectionService = new CalendarConnectionService(connectionRepository, calendarApi, clock);
  const driveApi = google === null ? null : new HttpGoogleDriveApi(google);
  const filesService = new GoogleFilesService(connectionService, driveApi);
  const mailApi = google === null ? null : new HttpGoogleMailApi(google);
  const accessService = new GoogleAccessService(
    connectionService,
    calendarApi === null || driveApi === null || mailApi === null
      ? null
      : {
          calendar: (token) => calendarApi.listCalendars(token),
          files: (token) => driveApi.listSpreadsheets(token),
          mail: (token) => mailApi.search(token, "in:inbox", 1),
        },
  );
  const gitHubConnectionRepository = new PostgresGitHubConnectionRepository(database);
  const gitHubConnectionService = new GitHubConnectionService(gitHubConnectionRepository, github);
  return {
    connectionRepository,
    connectionService,
    filesService,
    mailApi,
    accessService,
    gitHubConnectionRepository,
    gitHubConnectionService,
  };
}

/** Os serviços de fora como a Trama Engine os usa: agenda, GitHub, arquivos e e-mails. */
export function composeServices(
  database: Database,
  clock: Clock,
  connections: ReturnType<typeof composeConnections>,
) {
  const { connectionService, connectionRepository, filesService } = connections;
  const calendarLinkRepository = new PostgresCalendarLinkRepository(database);
  const email = new GmailService({
    connectionService,
    connectionRepository,
    mail: connections.mailApi,
    clock,
  });
  const calendar = new CalendarService({
    connectionService,
    connectionRepository,
    linkRepository: calendarLinkRepository,
    clock,
  });
  return {
    calendarLinkRepository,
    email,
    calendar,
    taskAgenda: new TaskAgendaService(calendar, calendarLinkRepository, clock),
    github: new GitHubService({
      connectionService: connections.gitHubConnectionService,
      connectionRepository: connections.gitHubConnectionRepository,
      writeRepository: new PostgresGitHubWriteRepository(database),
      clock,
    }),
    files: filesService,
  };
}

/** As credenciais do Google, quando o lugar que hospeda as tem. */
export function googleOf({
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
}: {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}): GoogleSettings | null {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return null;
  return { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET };
}

/** Monta a API com as peças de quem a hospeda: o Node, no PC, ou o Cloudflare. */
export function composeApi(pieces: Pieces) {
  const { database, clock, ai, interpreter, scripts, transcriber, google } = pieces;
  const { github, summarizer, inbox } = pieces;
  const connections = composeConnections(database, clock, google, github);
  const { connectionService, filesService, gitHubConnectionService } = connections;
  const { calendarLinkRepository, taskAgenda, ...outside } = composeServices(
    database,
    clock,
    connections,
  );
  const {
    accessKeyService,
    taskService,
    milestoneService,
    ledgerService,
    envelopeRepository,
    openingBalanceRepository,
    eventRepository,
    milestoneRepository,
    taskRepository,
    profileService,
  } = composeCore(database, clock, taskAgenda);
  const financeService = new FinanceService(
    envelopeRepository,
    taskRepository,
    openingBalanceRepository,
    new FinanceBoardService(ledgerService, new EverydayBudgetService(ledgerService)),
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
    chatRequestRepository: new PostgresChatRequestRepository(database, new ChatRequestMapper()),
    envelopeRepository,
    taskRepository,
    openingBalanceRepository,
    planDrafter: createPlanDrafter(ai),
    engine: ai === null && interpreter === null ? "rules" : "trained-model",
    phraseInterpreter: interpreter,
    chatPlanService: new ChatPlanService(phraseService, expensePlanService, taskPlanService, () =>
      crypto.randomUUID(),
    ),
    expensePlanService,
    taskPlanService,
    ledgerService,
    taskService,
    clock,
  });

  const flowRepository = new PostgresFlowRepository(database, new FlowMapper());
  const flowRunRepository = new PostgresFlowRunRepository(
    database,
    new FlowRunMapper(),
    new FlowStepMapper(),
  );
  const flowTaskService = new FlowTaskService(
    taskService,
    taskRepository,
    milestoneRepository,
    calendarLinkRepository,
    clock,
  );
  const flowNoticeService = new FlowNoticeService(
    new PostgresFlowNoticeRepository(database, new FlowNoticeMapper()),
  );
  const automationService = new AutomationService({
    flowRepository,
    flowRunRepository,
    eventStore: eventRepository,
    flowTaskService,
    notices: flowNoticeService,
    milestones: new FlowMilestoneService(milestoneService),
    ...outside,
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
  const flowHistoryService = new FlowHistoryService(flowRunRepository, clock);
  const newsService = new NewsService({
    inbox,
    flowNoticeService,
    flowHistoryService,
    taskService,
    clock,
  });
  const flowController = new FlowController({
    flowService,
    flowPlanService: new FlowPlanService(planBuilder, flowService),
    flowHistoryService,
    flowNoticeService,
    automationService,
  });

  // A ordem importa: o que veio da agenda chega às tarefas antes de os fluxos olharem.
  const routineService = new RoutineService(
    new PostgresRoutineRepository(database),
    [
      new AgendaChangesItem(outside.calendar, calendarLinkRepository, taskService, clock.timeZone),
      new AutomationsItem(automationService),
      new NewEmailsItem(outside.email, summarizer, clock),
      new DueTasksItem(taskRepository, clock),
    ],
    clock,
    (report) => newsService.publishRoutine(report),
  );

  const app = createApp({
    accessKeyService,
    automationService,
    newsService,
    healthController: new HealthController(),
    accessController: new AccessController(),
    activityController: new ActivityController(new ActivityService(eventRepository, clock)),
    financeController: new FinanceController(financeService),
    taskController: new TaskController(taskService),
    profileController: new ProfileController(profileService),
    milestoneController: new MilestoneController(milestoneService),
    chatController: new ChatController(chatService),
    flowController,
    routineController: new RoutineController(routineService),
    connectionController: new ConnectionController(
      connectionService,
      filesService,
      connections.accessService,
    ),
    gitHubConnectionController: new GitHubConnectionController(gitHubConnectionService),
    voiceController: new VoiceController(new TranscriptionService(transcriber)),
  });

  return { app, automationService, routineService, newsService };
}
