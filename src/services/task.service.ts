import { NotFoundError, ValidationError } from "../helpers/application-error";
import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import {
  SqliteTaskRepository,
  type TaskChange,
  type TaskRepository,
} from "../repositories/task.repository";
import {
  newTaskSchema,
  type Task,
  type TaskMoney,
  type TaskPriority,
  taskSchema,
} from "../schemas/task.schema";
import type { TaskOrigin } from "../schemas/task-event.schema";
import { ServiceBase } from "./_service.base";

/** Uma tarefa pedida. Quem pede escolhe o id: repetir o pedido não cria outra. */
export type TaskRequest = {
  id: string;
  title: string;
  priority?: TaskPriority;
  dueDate?: string | null;
  /** O horário do dia, `HH:MM` em 24 horas. Só vale junto de um prazo. */
  dueTime?: string | null;
  milestoneId?: string | null;
  money?: TaskMoney | null;
  /** Preenchido, a tarefa já nasce fechada nesse dia: um gasto que já foi pago, por exemplo. */
  closedDate?: string | null;
};

/** O que se quer mudar numa tarefa; o que não vier fica como está. */
export type TaskEdit = Partial<
  Pick<Task, "title" | "priority" | "dueDate" | "dueTime" | "milestoneId" | "money" | "closedDate">
>;

/** As tarefas guardadas e o que se faz com elas. É o único caminho para gravar uma. */
export class TaskService extends ServiceBase {
  private readonly taskRepository: TaskRepository;
  private readonly clock: Clock;

  constructor(
    taskRepository: TaskRepository = new SqliteTaskRepository(),
    clock: Clock = new SystemClock(),
  ) {
    super();
    this.taskRepository = taskRepository;
    this.clock = clock;
  }

  list(): Promise<Task[]> {
    return this.taskRepository.list();
  }

  async createTask(request: TaskRequest, origin: TaskOrigin = "person"): Promise<Task> {
    const [task] = await this.createTasks([request], origin);
    return task as Task;
  }

  /** Várias de uma vez: todas são gravadas, ou nenhuma. A que já existe fica como está. */
  async createTasks(
    requests: readonly TaskRequest[],
    origin: TaskOrigin = "person",
  ): Promise<Task[]> {
    const requested = requests.map((request) => this.newTask(request));
    const saved = new Map((await this.taskRepository.list()).map((task) => [task.id, task]));
    await this.taskRepository.record(
      requested
        .filter((task) => !saved.has(task.id))
        .map((task) => ({
          task,
          kinds: task.status === "closed" ? ["created", "closed"] : ["created"],
          origin,
        })),
    );
    return requested.map((task) => saved.get(task.id) ?? task);
  }

  /** Tirar o prazo tira também o horário. */
  editTask(taskId: string, edit: TaskEdit, origin: TaskOrigin = "person"): Promise<void> {
    return this.change(taskId, (task) => {
      const edited = { ...task, ...edit };
      const dueTime = edited.dueDate === null ? null : edited.dueTime;
      const changed = this.valid({ ...edited, dueTime });
      return { task: changed, kinds: isSameTask(task, changed) ? [] : ["edited"], origin };
    });
  }

  /** Com valor, fechar é pagar ou receber hoje. */
  closeTask(taskId: string, origin: TaskOrigin = "person"): Promise<void> {
    return this.change(taskId, (task) =>
      task.status === "closed"
        ? { task, kinds: [], origin }
        : {
            task: this.valid({ ...task, status: "closed", closedDate: this.clock.today() }),
            kinds: ["closed"],
            origin,
          },
    );
  }

  /** O valor volta a ser a pagar ou a receber. */
  reopenTask(taskId: string, origin: TaskOrigin = "person"): Promise<void> {
    return this.change(taskId, (task) =>
      task.status === "open"
        ? { task, kinds: [], origin }
        : {
            task: this.valid({ ...task, status: "open", closedDate: null }),
            kinds: ["reopened"],
            origin,
          },
    );
  }

  removeTask(taskId: string, origin: TaskOrigin = "person"): Promise<void> {
    return this.change(taskId, (task) => ({ task, kinds: ["removed"], origin }));
  }

  /** As tarefas de um milestone que deixou de existir ficam soltas. */
  async releaseFromMilestone(milestoneId: string, origin: TaskOrigin = "person"): Promise<void> {
    const tasks = await this.taskRepository.list();
    await this.taskRepository.record(
      tasks
        .filter((task) => task.milestoneId === milestoneId)
        .map((task) => ({ task: { ...task, milestoneId: null }, kinds: ["edited"], origin })),
    );
  }

  /** Sem nada para contar, nada é gravado: repetir um pedido não repete o evento. */
  private async change(taskId: string, changeOf: (task: Task) => TaskChange): Promise<void> {
    const task = (await this.taskRepository.list()).find((candidate) => candidate.id === taskId);
    if (task === undefined) throw new NotFoundError("task-not-found");
    const change = changeOf(task);
    if (change.kinds.length > 0) await this.taskRepository.record([change]);
  }

  private newTask({ closedDate = null, ...request }: TaskRequest): Task {
    const status = closedDate === null ? "open" : "closed";
    return this.withPastClosing(this.parse(newTaskSchema, { ...request, status, closedDate }));
  }

  private valid(task: Task): Task {
    return this.withPastClosing(this.parse(taskSchema, task));
  }

  private withPastClosing(task: Task): Task {
    if (task.closedDate !== null && task.closedDate > this.clock.today()) {
      throw new ValidationError("closed-date-in-future");
    }
    return task;
  }
}

function isSameTask(first: Task, second: Task): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}
