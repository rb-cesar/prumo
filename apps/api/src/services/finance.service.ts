import type { FinanceResponse } from "@prumo/shared/schemas/finance.schema";
import type { Clock } from "../infra/clock.ts";
import type { EnvelopeRepository } from "../repositories/envelope.repository.ts";
import type { OpeningBalanceRepository } from "../repositories/opening-balance.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { FinanceBoardService } from "./finance-board.service.ts";

export class FinanceService {
  private readonly envelopeRepository: EnvelopeRepository;
  private readonly taskRepository: TaskRepository;
  private readonly openingBalanceRepository: OpeningBalanceRepository;
  private readonly financeBoardService: FinanceBoardService;
  private readonly clock: Clock;

  constructor(
    envelopeRepository: EnvelopeRepository,
    taskRepository: TaskRepository,
    openingBalanceRepository: OpeningBalanceRepository,
    financeBoardService: FinanceBoardService,
    clock: Clock,
  ) {
    this.envelopeRepository = envelopeRepository;
    this.taskRepository = taskRepository;
    this.openingBalanceRepository = openingBalanceRepository;
    this.financeBoardService = financeBoardService;
    this.clock = clock;
  }

  async read(): Promise<FinanceResponse> {
    const [envelopes, tasks, openingBalanceInCents] = await Promise.all([
      this.envelopeRepository.list(),
      this.taskRepository.list(),
      this.openingBalanceRepository.get(),
    ]);
    return this.financeBoardService.boardOf(
      { envelopes, tasks, openingBalanceInCents },
      this.clock.today(),
    );
  }

  /** BR-F05. */
  saveOpeningBalance(amountInCents: number): Promise<void> {
    return this.openingBalanceRepository.save(amountInCents);
  }
}
