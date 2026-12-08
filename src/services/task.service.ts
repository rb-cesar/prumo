import { NotFoundError, ValidationError } from "../helpers/application-error";
import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import { SqliteTaskRepository, type TaskRepository } from "../repositories/task.repository";
import {
  newTaskSchema,
  type Task,
  type TaskMoney,
  type TaskPriority,
  type TaskScope,
  taskSchema,
} from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";
import { type Cycle, CycleService } from "./cycle.service";

/** Uma tarefa pedida. Quem pede escolhe o id: repetir o pedido grava o mesmo registro, não outro. */
export type TaskRequest = {
  id: string;
  title: string;
  priority?: TaskPriority;
  dueDate: string | null;
  /** O horário do dia, `HH:MM` em 24 horas. Só vale junto de um prazo. */
  dueTime?: string | null;
  placement: TaskScope;
  /** Já feita: a tarefa nasce concluída, hoje, no ciclo atual, seja qual for o `placement`. */
  done?: boolean;
  money: TaskMoney | null;
};

/** As tarefas guardadas e o que se faz com elas: criar, puxar, mover e apagar. */
export class TaskService extends ServiceBase {
  private readonly taskRepository: TaskRepository;
  private readonly clock: Clock;
  private readonly cycleService: CycleService;

  constructor(
    taskRepository: TaskRepository = new SqliteTaskRepository(),
    clock: Clock = new SystemClock(),
    cycleService = new CycleService(),
  ) {
    super();
    this.taskRepository = taskRepository;
    this.clock = clock;
    this.cycleService = cycleService;
  }

  list(): Promise<Task[]> {
    return this.taskRepository.list();
  }

  async createTask(request: TaskRequest): Promise<Task> {
    const [task] = await this.createTasks([request]);
    return task as Task;
  }

  /** Várias tarefas confirmadas de uma vez: todas são conferidas antes de qualquer gravação. */
  async createTasks(requests: readonly TaskRequest[]): Promise<Task[]> {
    const tasks = requests.map((request) => this.newOfToday(request));
    for (const task of tasks) await this.taskRepository.save(task);
    return tasks;
  }

  /** BR-T07: "Puxar" leva a tarefa ao ciclo de hoje. */
  async pullToCycle(taskId: string): Promise<void> {
    const task = await this.require(taskId);
    const currentCycle = this.cycleService.containing(this.clock.today());
    await this.taskRepository.save(this.pulledTo(task, currentCycle));
  }

  /** BR-T07: "Mover para o backlog". */
  async moveToBacklog(taskId: string): Promise<void> {
    await this.taskRepository.save(this.returnedToBacklog(await this.require(taskId)));
  }

  remove(taskId: string): Promise<void> {
    return this.taskRepository.remove(taskId);
  }

  /** A tarefa como fica ao ir para um ciclo. */
  pulledTo(task: Task, cycle: Cycle): Task {
    return this.parse(taskSchema, { ...task, cycleStart: cycle.start });
  }

  /** A tarefa como fica no backlog. Fazendo só existe dentro de um ciclo, então volta para A fazer. */
  returnedToBacklog(task: Task): Task {
    if (task.stage === "done") throw new ValidationError("done-task-stays-in-cycle");
    const stage = task.stage === "doing" ? "todo" : task.stage;
    return this.parse(taskSchema, { ...task, stage, cycleStart: null });
  }

  private newOfToday({ placement, done, ...request }: TaskRequest): Task {
    const today = this.clock.today();
    const currentCycle = this.cycleService.containing(today);
    const isDone = done === true;
    return this.parse(newTaskSchema, {
      ...request,
      cycleStart: isDone || placement === "cycle" ? currentCycle.start : null,
      stage: isDone ? "done" : "todo",
      doneDate: isDone ? today : null,
    });
  }

  private async require(taskId: string): Promise<Task> {
    const task = (await this.taskRepository.list()).find((candidate) => candidate.id === taskId);
    if (task === undefined) throw new NotFoundError("task-not-found");
    return task;
  }
}
