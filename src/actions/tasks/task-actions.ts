import { Cycle } from "../../domain/tasks/cycle";
import { Task, type TaskMoney, type TaskPriority } from "../../domain/tasks/task";
import {
  TaskRuleViolation,
  type TaskRuleViolationReason,
} from "../../domain/tasks/task-rule-violation";
import type { Clock } from "../../infra/clock";
import type { TasksRepository } from "../../repositories/tasks";
import { ActionGroup, type ActionHandler } from "../action-group";

export type CreateTask = {
  parameters: {
    /** Quem pede escolhe o id, como no gasto. */
    id: string;
    title: string;
    priority?: TaskPriority;
    dueDate: string | null;
    /** O horário do dia, `HH:MM` em 24 horas. Só vale junto de um prazo. */
    dueTime?: string | null;
    placement: "cycle" | "backlog";
    money: TaskMoney | null;
  };
  output: { taskId: string };
  reason: TaskRuleViolationReason;
};

export type TaskActionMap = {
  createTask: CreateTask;
};

/** O compilador obriga a lista a ter todos os nomes do mapa; o teste confere o cadastro de cada um. */
const everyTaskAction: Record<keyof TaskActionMap, true> = { createTask: true };
export const taskActionNames = Object.keys(everyTaskAction) as (keyof TaskActionMap)[];

export type TaskActionDeps = { tasks: TasksRepository; clock: Clock };

export class TaskActions extends ActionGroup<TaskActionMap> {
  private readonly deps: TaskActionDeps;

  constructor(deps: TaskActionDeps) {
    super();
    this.deps = deps;
    this.register("createTask", (parameters) => this.createTask(parameters));
  }

  private async createTask({
    placement,
    ...request
  }: CreateTask["parameters"]): ReturnType<ActionHandler<CreateTask>> {
    let task: Task;
    try {
      const cycle = placement === "cycle" ? Cycle.containing(this.deps.clock.today()) : null;
      task = Task.create({ ...request, cycle });
    } catch (error) {
      if (error instanceof TaskRuleViolation) return { ok: false, reason: error.reason };
      throw error;
    }
    await this.deps.tasks.save(task);
    return { ok: true, output: { taskId: task.id } };
  }
}
