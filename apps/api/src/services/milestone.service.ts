import type { EventActor } from "@prumo/event-log";
import type {
  CreateMilestoneRequest,
  EditMilestoneRequest,
  MilestoneListResponse,
  MilestoneRefusal,
  MilestoneStatus,
} from "@prumo/shared/schemas/milestone.schema";
import { milestoneSchema } from "@prumo/shared/schemas/milestone.schema";
import { NotFoundError } from "../helpers/application-error.ts";
import {
  milestoneCreationEvent,
  milestoneEditEvents,
  milestoneRemovalEvent,
  milestoneStatusEvents,
} from "../helpers/milestone-events.ts";
import { taskReleaseEvent } from "../helpers/task-events.ts";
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
  create(request: CreateMilestoneRequest, origin: EventActor = "person"): Promise<void> {
    const milestone = { ...request, closedDate: null };
    return this.milestoneRepository.add(milestone, [milestoneCreationEvent(milestone, origin)]);
  }

  async edit(
    milestoneId: string,
    request: EditMilestoneRequest,
    origin: EventActor = "person",
  ): Promise<void> {
    const milestone = await this.require(milestoneId);
    const changed = milestoneSchema.parse({ ...milestone, ...request });
    await this.milestoneRepository.save(changed, milestoneEditEvents(milestone, changed, origin));
  }

  /** Fechar o milestone não mexe nas tarefas dele. */
  async changeStatus(
    milestoneId: string,
    status: MilestoneStatus,
    origin: EventActor = "person",
  ): Promise<void> {
    const milestone = await this.require(milestoneId);
    const closedDate = status === "closed" ? (milestone.closedDate ?? this.clock.today()) : null;
    const changed = { ...milestone, closedDate };
    await this.milestoneRepository.save(changed, milestoneStatusEvents(milestone, changed, origin));
  }

  /** As tarefas ficam, soltas. Vêm antes: se algo falhar no meio, nenhuma aponta para um excluído. */
  async remove(milestoneId: string, origin: EventActor = "person"): Promise<void> {
    const milestone = await this.milestoneRepository.findById(milestoneId);
    if (milestone === null) return;
    await this.taskRepository.releaseFromMilestone(milestoneId, (task) =>
      taskReleaseEvent(task, origin),
    );
    await this.milestoneRepository.remove(milestoneId, [milestoneRemovalEvent(milestone, origin)]);
  }

  private async require(milestoneId: string) {
    const milestone = await this.milestoneRepository.findById(milestoneId);
    if (milestone === null) throw new NotFoundError<MilestoneRefusal>("milestone-not-found");
    return milestone;
  }
}
