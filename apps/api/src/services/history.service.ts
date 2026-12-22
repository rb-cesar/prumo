import type { HistoryResponse } from "@prumo/shared/schemas/history.schema";
import type { Clock } from "../infra/clock.ts";
import type { CycleClosingRepository } from "../repositories/cycle-closing.repository.ts";
import type { CycleReviewRepository } from "../repositories/cycle-review.repository.ts";
import type { EnvelopeRepository } from "../repositories/envelope.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { TransactionRepository } from "../repositories/transaction.repository.ts";
import type { HistoryBoardService } from "./history-board.service.ts";

export class HistoryService {
  private readonly taskRepository: TaskRepository;
  private readonly transactionRepository: TransactionRepository;
  private readonly envelopeRepository: EnvelopeRepository;
  private readonly cycleClosingRepository: CycleClosingRepository;
  private readonly cycleReviewRepository: CycleReviewRepository;
  private readonly historyBoardService: HistoryBoardService;
  private readonly clock: Clock;

  constructor(
    taskRepository: TaskRepository,
    transactionRepository: TransactionRepository,
    envelopeRepository: EnvelopeRepository,
    cycleClosingRepository: CycleClosingRepository,
    cycleReviewRepository: CycleReviewRepository,
    historyBoardService: HistoryBoardService,
    clock: Clock,
  ) {
    this.taskRepository = taskRepository;
    this.transactionRepository = transactionRepository;
    this.envelopeRepository = envelopeRepository;
    this.cycleClosingRepository = cycleClosingRepository;
    this.cycleReviewRepository = cycleReviewRepository;
    this.historyBoardService = historyBoardService;
    this.clock = clock;
  }

  async read(timelineLimit: number): Promise<HistoryResponse> {
    const [tasks, transactions, envelopes, closings, reviews] = await Promise.all([
      this.taskRepository.list(),
      this.transactionRepository.list(),
      this.envelopeRepository.list(),
      this.cycleClosingRepository.list(),
      this.cycleReviewRepository.list(),
    ]);
    return this.historyBoardService.boardOf(
      { tasks, transactions, envelopes, closings, reviews },
      this.clock.today(),
      timelineLimit,
    );
  }
}
