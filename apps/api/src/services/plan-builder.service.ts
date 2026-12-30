import { type BuiltPlan, buildPlan, type FlowPlan, type FlowPlanDirectory } from "trama-engine";
import type { CalendarConnectionService } from "./calendar-connection.service.ts";
import type { GitHubConnectionService } from "./github-connection.service.ts";
import type { GoogleFilesService } from "./google-files.service.ts";
import type { MilestoneService } from "./milestone.service.ts";
import type { TaskService } from "./task.service.ts";

export type PlanSources = {
  connectionService: CalendarConnectionService;
  filesService: GoogleFilesService;
  gitHubConnectionService: GitHubConnectionService;
  taskService: TaskService;
  milestoneService: MilestoneService;
};

/** Um serviço de fora que falha não impede o plano que não usa nada dele. */
const orNone = <Item>(listing: Promise<Item[]>) =>
  listing.catch((error: unknown) => {
    console.error(error);
    return [] as Item[];
  });

/** Confere um plano contra o que a pessoa tem hoje: agendas, planilhas, repositórios e tarefas. */
export class PlanBuilderService {
  private readonly sources: PlanSources;

  constructor(sources: PlanSources) {
    this.sources = sources;
  }

  async build(plan: FlowPlan): Promise<BuiltPlan> {
    return buildPlan(plan, await this.directory());
  }

  /** O que há hoje para escolher pelo nome. */
  async directory(): Promise<FlowPlanDirectory> {
    const { connectionService, filesService, gitHubConnectionService } = this.sources;
    const { taskService, milestoneService } = this.sources;
    const titled = ({ id, title }: { id: string; title: string }) => ({ id, name: title });
    const [calendars, spreadsheets, repositories, { tasks }, { milestones }] = await Promise.all([
      orNone(connectionService.listCalendars()),
      orNone(filesService.listSpreadsheets().then((listed) => listed.spreadsheets)),
      orNone(gitHubConnectionService.listRepositories()),
      taskService.list(),
      milestoneService.list(),
    ]);
    return {
      calendars,
      spreadsheets,
      repositories,
      tasks: tasks.map(titled),
      milestones: milestones.map(titled),
    };
  }
}
