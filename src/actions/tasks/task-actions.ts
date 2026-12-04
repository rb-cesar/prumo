import { Cycle } from "../../domain/tasks/cycle";
import { Task, type TaskMoney, type TaskPriority, type TaskStage } from "../../domain/tasks/task";
import {
  TaskRuleViolation,
  type TaskRuleViolationReason,
} from "../../domain/tasks/task-rule-violation";
import { TaskStageChange } from "../../domain/tasks/task-stage-change";
import { ValidationError } from "../../helpers/application-error";
import type { Clock } from "../../infra/clock";
import type { TasksRepository } from "../../repositories/tasks";
import type { Transaction, TransactionRefusal } from "../../schemas/transaction.schema";
import type { TransactionService } from "../../services/transaction.service";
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
    /** Já feita: a tarefa nasce concluída, hoje, no ciclo atual, seja qual for o `placement`. */
    done?: boolean;
    money: TaskMoney | null;
  };
  output: { taskId: string };
  reason: TaskRuleViolationReason;
};

/** Várias tarefas confirmadas de uma vez: todas são conferidas antes de qualquer gravação. */
export type CreateTasks = {
  parameters: { tasks: CreateTask["parameters"][] };
  output: { taskIds: string[] };
  reason: TaskRuleViolationReason;
};

/**
 * Muda a etapa de uma tarefa. Reabrir uma concluída remove o lançamento que ela gerou; concluir uma
 * com valor lança no financeiro quando quem pede manda lançar.
 */
export type ChangeTaskStage = {
  parameters: {
    taskId: string;
    stage: TaskStage;
    /** `null`: só muda a etapa. O id do lançamento vem de quem pede, como no gasto. */
    posting: { transactionId: string; envelopeId: string | null } | null;
  };
  output: { taskId: string };
  reason: TaskRuleViolationReason | TransactionRefusal | "task-not-found";
};

export type TaskActionMap = {
  createTask: CreateTask;
  createTasks: CreateTasks;
  changeTaskStage: ChangeTaskStage;
};

/** O compilador obriga a lista a ter todos os nomes do mapa; o teste confere o cadastro de cada um. */
const everyTaskAction: Record<keyof TaskActionMap, true> = {
  createTask: true,
  createTasks: true,
  changeTaskStage: true,
};
export const taskActionNames = Object.keys(everyTaskAction) as (keyof TaskActionMap)[];

export type TaskActionDeps = {
  tasks: TasksRepository;
  transactionService: TransactionService;
  clock: Clock;
};

export class TaskActions extends ActionGroup<TaskActionMap> {
  private readonly deps: TaskActionDeps;

  constructor(deps: TaskActionDeps) {
    super();
    this.deps = deps;
    this.register("createTask", (parameters) => this.createTask(parameters));
    this.register("createTasks", (parameters) => this.createTasks(parameters));
    this.register("changeTaskStage", (parameters) => this.changeTaskStage(parameters));
  }

  private async createTask(
    request: CreateTask["parameters"],
  ): ReturnType<ActionHandler<CreateTask>> {
    const built = this.build([request]);
    if (!built.ok) return built;
    for (const task of built.tasks) await this.deps.tasks.save(task);
    return { ok: true, output: { taskId: request.id } };
  }

  private async createTasks({
    tasks: requests,
  }: CreateTasks["parameters"]): ReturnType<ActionHandler<CreateTasks>> {
    const built = this.build(requests);
    if (!built.ok) return built;
    for (const task of built.tasks) await this.deps.tasks.save(task);
    return { ok: true, output: { taskIds: built.tasks.map((task) => task.id) } };
  }

  /** Confere a tarefa e o lançamento antes de gravar qualquer um dos dois. */
  private async changeTaskStage({
    taskId,
    stage,
    posting,
  }: ChangeTaskStage["parameters"]): ReturnType<ActionHandler<ChangeTaskStage>> {
    const { tasks, transactionService, clock } = this.deps;
    const task = (await tasks.list()).find((candidate) => candidate.id === taskId);
    if (task === undefined) return { ok: false, reason: "task-not-found" };

    const today = clock.today();
    const change = TaskStageChange.of(task, stage);
    let moved: Task;
    let posted: Transaction | null = null;
    try {
      moved = change.movedTask(today);
      if (posting !== null) {
        const { transactionId: id, envelopeId } = posting;
        posted = change.postedTransaction({ id, today, envelopeId });
      }
    } catch (error) {
      if (error instanceof TaskRuleViolation) return { ok: false, reason: error.reason };
      // O lançamento é conferido pelo schema, que recusa com um dos motivos dele.
      if (error instanceof ValidationError) {
        return { ok: false, reason: error.reason as TransactionRefusal };
      }
      throw error;
    }

    await tasks.save(moved);
    if (change.removesPostedTransaction) await transactionService.removeOfTask(taskId);
    if (posted !== null) await transactionService.record(posted);
    return { ok: true, output: { taskId } };
  }

  /** Monta as tarefas no ciclo de hoje, ou no backlog, e confere todas antes de qualquer gravação. */
  private build(
    requests: readonly CreateTask["parameters"][],
  ): { ok: true; tasks: Task[] } | { ok: false; reason: TaskRuleViolationReason } {
    const today = this.deps.clock.today();
    const currentCycle = Cycle.containing(today);
    try {
      const tasks = requests.map(({ placement, done, ...request }) => {
        if (done === true) {
          return Task.create({ ...request, cycle: currentCycle }).moveToStage("done", today);
        }
        return Task.create({ ...request, cycle: placement === "cycle" ? currentCycle : null });
      });
      return { ok: true, tasks };
    } catch (error) {
      if (error instanceof TaskRuleViolation) return { ok: false, reason: error.reason };
      throw error;
    }
  }
}
