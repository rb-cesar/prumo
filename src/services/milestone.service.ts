import { NotFoundError } from "../helpers/application-error";
import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import {
  type MilestoneRepository,
  SqliteMilestoneRepository,
} from "../repositories/milestone.repository";
import { type Milestone, milestoneSchema, newMilestoneSchema } from "../schemas/milestone.schema";
import { ServiceBase } from "./_service.base";
import { TaskService } from "./task.service";

/** Um milestone pedido. Quem pede escolhe o id: repetir o pedido grava o mesmo registro. */
export type MilestoneRequest = { id: string; title: string; dueDate: string | null };

export type MilestoneEdit = Partial<Omit<MilestoneRequest, "id">>;

/** Os milestones guardados e o que se faz com eles. É o único caminho para gravar um. */
export class MilestoneService extends ServiceBase {
  private readonly milestoneRepository: MilestoneRepository;
  private readonly taskService: TaskService;
  private readonly clock: Clock;

  constructor(
    milestoneRepository: MilestoneRepository = new SqliteMilestoneRepository(),
    taskService: TaskService = new TaskService(),
    clock: Clock = new SystemClock(),
  ) {
    super();
    this.milestoneRepository = milestoneRepository;
    this.taskService = taskService;
    this.clock = clock;
  }

  list(): Promise<Milestone[]> {
    return this.milestoneRepository.list();
  }

  async create(request: MilestoneRequest): Promise<Milestone> {
    const milestone = this.parse(newMilestoneSchema, request);
    await this.milestoneRepository.save(milestone);
    return milestone;
  }

  edit(milestoneId: string, edit: MilestoneEdit): Promise<void> {
    return this.change(milestoneId, edit);
  }

  /** Fechar o milestone não mexe nas tarefas dele. */
  close(milestoneId: string): Promise<void> {
    return this.change(milestoneId, { closedDate: this.clock.today() });
  }

  reopen(milestoneId: string): Promise<void> {
    return this.change(milestoneId, { closedDate: null });
  }

  /** As tarefas ficam, soltas. Vêm antes: se algo falhar no meio, nenhuma aponta para o que não existe. */
  async remove(milestoneId: string): Promise<void> {
    await this.taskService.releaseFromMilestone(milestoneId);
    await this.milestoneRepository.remove(milestoneId);
  }

  private async change(milestoneId: string, changes: Partial<Milestone>): Promise<void> {
    const milestones = await this.milestoneRepository.list();
    const milestone = milestones.find((candidate) => candidate.id === milestoneId);
    if (milestone === undefined) throw new NotFoundError("milestone-not-found");
    await this.milestoneRepository.save(this.parse(milestoneSchema, { ...milestone, ...changes }));
  }
}
