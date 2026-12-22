import type {
  Task,
  TaskCompletionResponse,
  TaskRefusal,
  TaskStageRequest,
} from "@prumo/shared/schemas/task.schema";
import { NotFoundError, ValidationError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import type { EnvelopeRepository } from "../repositories/envelope.repository.ts";
import type { OpeningBalanceRepository } from "../repositories/opening-balance.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { TransactionRepository } from "../repositories/transaction.repository.ts";
import type { TaskCompletionService } from "./task-completion.service.ts";

/** Concluir pode lançar no financeiro. Reabrir desfaz o lançamento (BR-T03). */
export class TaskStageChangeService {
  private readonly taskRepository: TaskRepository;
  private readonly transactionRepository: TransactionRepository;
  private readonly envelopeRepository: EnvelopeRepository;
  private readonly openingBalanceRepository: OpeningBalanceRepository;
  private readonly taskCompletionService: TaskCompletionService;
  private readonly clock: Clock;

  constructor(
    taskRepository: TaskRepository,
    transactionRepository: TransactionRepository,
    envelopeRepository: EnvelopeRepository,
    openingBalanceRepository: OpeningBalanceRepository,
    taskCompletionService: TaskCompletionService,
    clock: Clock,
  ) {
    this.taskRepository = taskRepository;
    this.transactionRepository = transactionRepository;
    this.envelopeRepository = envelopeRepository;
    this.openingBalanceRepository = openingBalanceRepository;
    this.taskCompletionService = taskCompletionService;
    this.clock = clock;
  }

  async completionOf(taskId: string): Promise<TaskCompletionResponse> {
    const [task, envelopes, transactions, openingBalanceInCents] = await Promise.all([
      this.require(taskId),
      this.envelopeRepository.list(),
      this.transactionRepository.list(),
      this.openingBalanceRepository.get(),
    ]);
    const context = {
      envelopes,
      transactions,
      openingBalanceInCents: openingBalanceInCents ?? 0,
    };
    return {
      completion: this.taskCompletionService.previewOf(task, context, this.clock.today()),
    };
  }

  /** Mexe no lançamento antes da tarefa: se falhar no meio, repetir o pedido resolve. */
  async change(taskId: string, { stage, posting }: TaskStageRequest): Promise<void> {
    const task = await this.require(taskId);
    if (stage === "doing" && task.cycleStart === null) {
      throw new ValidationError<TaskRefusal>("doing-only-in-cycle");
    }
    const today = this.clock.today();

    if (stage === "done") {
      const posted =
        posting === null ? null : this.taskCompletionService.toTransaction(task, posting, today);
      if (posted !== null) {
        await this.requireEnvelope(posted.envelopeId);
        await this.transactionRepository.save(posted);
      }
    } else if (task.stage === "done") {
      await this.transactionRepository.removeOfTask(taskId);
    }

    // Mantém o dia da primeira conclusão.
    const doneDate = stage === "done" ? (task.doneDate ?? today) : null;
    await this.taskRepository.save({ ...task, stage, doneDate });
  }

  private async require(taskId: string): Promise<Task> {
    const task = await this.taskRepository.findById(taskId);
    if (task === null) throw new NotFoundError<TaskRefusal>("task-not-found");
    return task;
  }

  private async requireEnvelope(envelopeId: string | null): Promise<void> {
    if (envelopeId === null) return;
    const envelopes = await this.envelopeRepository.list();
    if (!envelopes.some((envelope) => envelope.id === envelopeId)) {
      throw new NotFoundError<TaskRefusal>("envelope-not-found");
    }
  }
}
