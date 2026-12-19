import { NotFoundError } from "../helpers/application-error";
import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import { SqliteTaskRepository, type TaskRepository } from "../repositories/task.repository";
import { type Task, type TaskStage, taskSchema } from "../schemas/task.schema";
import type { Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";
import { type TaskCompletion, TaskCompletionService } from "./task-completion.service";
import { TransactionService } from "./transaction.service";

/** Lançar junto com a conclusão. O id do lançamento vem de quem pede, como no gasto. */
export type StagePosting = { transactionId: string; envelopeId: string | null };

/** `posting` nulo: só muda a etapa. */
export type StageChangeRequest = { taskId: string; stage: TaskStage; posting: StagePosting | null };

/**
 * A mudança de etapa de uma tarefa e o que ela mexe no financeiro: concluir uma tarefa com valor
 * pergunta se lança, e reabrir uma concluída remove o lançamento que ela gerou.
 */
export class TaskStageChangeService extends ServiceBase {
  private readonly taskRepository: TaskRepository;
  private readonly transactionService: TransactionService;
  private readonly clock: Clock;
  private readonly taskCompletionService: TaskCompletionService;

  constructor(
    taskRepository: TaskRepository = new SqliteTaskRepository(),
    transactionService: TransactionService = new TransactionService(),
    clock: Clock = new SystemClock(),
    taskCompletionService = new TaskCompletionService(),
  ) {
    super();
    this.taskRepository = taskRepository;
    this.transactionService = transactionService;
    this.clock = clock;
    this.taskCompletionService = taskCompletionService;
  }

  /** Confere a tarefa e o lançamento antes de gravar qualquer um dos dois. */
  async change({ taskId, stage, posting }: StageChangeRequest): Promise<void> {
    const tasks = await this.taskRepository.list();
    const task = tasks.find((candidate) => candidate.id === taskId);
    if (task === undefined) throw new NotFoundError("task-not-found");

    const today = this.clock.today();
    const moved = this.movedTask(task, stage, today);
    const posted =
      posting === null
        ? null
        : this.postedTransaction(task, stage, {
            id: posting.transactionId,
            today,
            envelopeId: posting.envelopeId,
          });

    await this.taskRepository.save(moved);
    if (this.removesPostedTransaction(task, stage)) {
      await this.transactionService.removeOfTask(taskId);
    }
    if (posted !== null) await this.transactionService.record(posted);
  }

  /** BR-T02 e BR-T03: a troca de etapa é livre; Feito guarda o dia, sair de Feito apaga. */
  movedTask(task: Task, stage: TaskStage, today: string): Task {
    return this.parse(taskSchema, { ...task, stage, doneDate: stage === "done" ? today : null });
  }

  /** BR-T03: tocar no círculo conclui uma tarefa aberta e reabre uma feita em A fazer. */
  toggledStage(task: Task): TaskStage {
    return task.stage === "done" ? "todo" : "done";
  }

  /** O lançamento a perguntar à pessoa. `null`: a mudança vale na hora. */
  completionToAsk(task: Task, stage: TaskStage): TaskCompletion | null {
    const isCompleting = stage === "done" && task.stage !== "done";
    return isCompleting ? this.taskCompletionService.of(task) : null;
  }

  removesPostedTransaction(task: Task, stage: TaskStage): boolean {
    return task.stage === "done" && stage !== "done";
  }

  /** O lançamento, se a pessoa quis lançar. `null` quando esta mudança não tem o que lançar. */
  postedTransaction(
    task: Task,
    stage: TaskStage,
    input: { id: string; today: string; envelopeId: string | null },
  ): Transaction | null {
    const completion = this.completionToAsk(task, stage);
    return completion === null ? null : this.taskCompletionService.toTransaction(completion, input);
  }
}
