import type { GitHubApi } from "../infra/github/github-api.ts";
import type { GoogleCalendarApi } from "../infra/google/google-calendar-api.ts";
import type { GoogleDriveApi } from "../infra/google/google-drive-api.ts";
import type { GoogleMailApi } from "../infra/google/google-mail-api.ts";
import { WorkerScriptSandbox } from "../infra/script-sandbox/worker-script-sandbox.ts";
import { TaskEventMapper } from "../mappers/task-event.mapper.ts";
import { InMemoryCalendarLinkRepository } from "../repositories/calendar-link.repository.ts";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository.ts";
import { InMemoryEventRepository } from "../repositories/event.repository.ts";
import { InMemoryFlowRepository } from "../repositories/flow.repository.ts";
import { InMemoryFlowNoticeRepository } from "../repositories/flow-notice.repository.ts";
import { InMemoryFlowRunRepository } from "../repositories/flow-run.repository.ts";
import { InMemoryGitHubConnectionRepository } from "../repositories/github-connection.repository.ts";
import { InMemoryGitHubWriteRepository } from "../repositories/github-write.repository.ts";
import { InMemoryGoogleConnectionRepository } from "../repositories/google-connection.repository.ts";
import { InMemoryMilestoneRepository } from "../repositories/milestone.repository.ts";
import { InMemoryTaskRepository } from "../repositories/task.repository.ts";
import { AutomationService } from "../services/automation.service.ts";
import { CalendarService } from "../services/calendar.service.ts";
import { CalendarConnectionService } from "../services/calendar-connection.service.ts";
import { FlowMilestoneService } from "../services/flow-milestone.service.ts";
import { FlowNoticeService } from "../services/flow-notice.service.ts";
import { FlowTaskService } from "../services/flow-task.service.ts";
import { GitHubService } from "../services/github.service.ts";
import { GitHubConnectionService } from "../services/github-connection.service.ts";
import { GmailService } from "../services/gmail.service.ts";
import { GoogleFilesService } from "../services/google-files.service.ts";
import { MilestoneService } from "../services/milestone.service.ts";
import { MilestoneListService } from "../services/milestone-list.service.ts";
import { TaskService } from "../services/task.service.ts";
import { TaskListService } from "../services/task-list.service.ts";
import { FakeGitHub } from "./fake-github.ts";
import { FixedClock } from "./fixed-clock.ts";

const unusedGitHub: GitHubApi = new FakeGitHub();

/** A automação inteira, com tudo na memória. */
import { NO_AGENDA } from "./tasks.ts";
export function createTestAutomation(
  google: GoogleCalendarApi | null = null,
  github = unusedGitHub,
  drive: GoogleDriveApi | null = null,
  mail: GoogleMailApi | null = null,
) {
  const clock = new FixedClock("2026-12-22");
  const eventRepository = new InMemoryEventRepository();
  const taskRepository = new InMemoryTaskRepository(eventRepository);
  const milestoneRepository = new InMemoryMilestoneRepository(eventRepository);
  const flowRepository = new InMemoryFlowRepository();
  const flowRunRepository = new InMemoryFlowRunRepository();
  const flowNoticeRepository = new InMemoryFlowNoticeRepository();
  const taskService = new TaskService(
    taskRepository,
    milestoneRepository,
    new InMemoryEnvelopeRepository([]),
    new TaskListService(),
    clock,
    eventRepository,
    new TaskEventMapper(),
    NO_AGENDA,
  );
  const calendarLinkRepository = new InMemoryCalendarLinkRepository();
  const connectionRepository = new InMemoryGoogleConnectionRepository();
  const connectionService = new CalendarConnectionService(connectionRepository, google, clock);
  const filesService = new GoogleFilesService(connectionService, drive);
  const email = new GmailService({ connectionService, connectionRepository, mail, clock });
  const gitHubConnectionRepository = new InMemoryGitHubConnectionRepository();
  const gitHubConnectionService = new GitHubConnectionService(gitHubConnectionRepository, github);
  const milestoneService = new MilestoneService(
    milestoneRepository,
    taskRepository,
    new MilestoneListService(),
    clock,
  );
  const automation = new AutomationService({
    flowRepository,
    flowRunRepository,
    eventStore: eventRepository,
    flowTaskService: new FlowTaskService(
      taskService,
      taskRepository,
      milestoneRepository,
      calendarLinkRepository,
      clock,
    ),
    email,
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
    notices: new FlowNoticeService(flowNoticeRepository),
    milestones: new FlowMilestoneService(milestoneService),
    files: filesService,
    scripts: new WorkerScriptSandbox(),
    clock,
  });
  return {
    clock,
    automation,
    taskService,
    taskRepository,
    milestoneRepository,
    eventRepository,
    flowRepository,
    flowRunRepository,
    flowNoticeRepository,
    calendarLinkRepository,
    connectionRepository,
    gitHubConnectionRepository,
  };
}
