import type {
  CreateMilestoneRequest,
  EditMilestoneRequest,
  MilestoneListResponse,
  MilestoneRefusal,
  MilestoneStatus,
} from "@prumo/shared/schemas/milestone.schema";
import { milestoneSchema } from "@prumo/shared/schemas/milestone.schema";
import { NotFoundError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import type { MilestoneRepository } from "../repositories/milestone.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { MilestoneListService } from "./milestone-list.service.ts";

export class MilestoneService {
  private readonly milestoneRepository: MilestoneRepository;
  private readonly taskRepository: TaskRepository;
  private readonly milestoneListService: MilestoneListService;
  private readonly clock: Clock;

  constructor(
    milestoneRepository: MilestoneRepository,
    taskRepository: TaskRepository,
    milestoneListService: MilestoneListService,
    clock: Clock,
  ) {
    this.milestoneRepository = milestoneRepository;
    this.taskRepository = taskRepository;
    this.milestoneListService = milestoneListService;
    this.clock = clock;
  }

  async list(): Promise<MilestoneListResponse> {
    const [milestones, tasks] = await Promise.all([
      this.milestoneRepository.list(),
      this.taskRepository.list(),
    ]);
    return {
      today: this.clock.today(),
      milestones: this.milestoneListService.of(milestones, tasks),
      looseOpenCount: this.milestoneListService.looseOpenCount(tasks),
    };
  }

  /** Repetir o pedido não cria outro. */
  create(request: CreateMilestoneRequest): Promise<void> {
    return this.milestoneRepository.add({ ...request, closedDate: null });
  }

  async edit(milestoneId: string, request: EditMilestoneRequest): Promise<void> {
    const milestone = await this.require(milestoneId);
    await this.milestoneRepository.save(milestoneSchema.parse({ ...milestone, ...request }));
  }

  /** Fechar o milestone não mexe nas tarefas dele. */
  async changeStatus(milestoneId: string, status: MilestoneStatus): Promise<void> {
    const milestone = await this.require(milestoneId);
    const closedDate = status === "closed" ? (milestone.closedDate ?? this.clock.today()) : null;
    await this.milestoneRepository.save({ ...milestone, closedDate });
  }

  /** As tarefas ficam, soltas. Vêm antes: se algo falhar no meio, nenhuma aponta para um excluído. */
  async remove(milestoneId: string): Promise<void> {
    await this.taskRepository.releaseFromMilestone(milestoneId, "person");
    await this.milestoneRepository.remove(milestoneId);
  }

  private async require(milestoneId: string) {
    const milestone = await this.milestoneRepository.findById(milestoneId);
    if (milestone === null) throw new NotFoundError<MilestoneRefusal>("milestone-not-found");
    return milestone;
  }
}
