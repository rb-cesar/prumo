import type { Clock } from "../../infra/clock.ts";
import type { TaskRepository } from "../../repositories/task.repository.ts";
import type { RoutineFindings, RoutineItem } from "../routine.service.ts";

/** As tarefas abertas com prazo hoje ou vencido. */
export class DueTasksItem implements RoutineItem {
  readonly name = "tasks";
  private readonly taskRepository: TaskRepository;
  private readonly clock: Clock;

  constructor(taskRepository: TaskRepository, clock: Clock) {
    this.taskRepository = taskRepository;
    this.clock = clock;
  }

  async run(): Promise<RoutineFindings> {
    const today = this.clock.today();
    const due = (await this.taskRepository.list()).filter(
      ({ status, dueDate }) => status === "open" && dueDate !== null && dueDate <= today,
    );
    return { dueTaskIds: due.map((task) => task.id) };
  }
}
