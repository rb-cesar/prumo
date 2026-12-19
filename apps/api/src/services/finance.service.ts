import type { FinanceResponse } from "@prumo/shared/schemas/finance.schema";
import type { Clock } from "../infra/clock.ts";
import type { EnvelopeRepository } from "../repositories/envelope.repository.ts";
import type { OpeningBalanceRepository } from "../repositories/opening-balance.repository.ts";
import type { TransactionRepository } from "../repositories/transaction.repository.ts";
import type { FinanceBoardService } from "./finance-board.service.ts";

/** As finanças de hoje e o saldo inicial da conta. */
export class FinanceService {
  private readonly envelopeRepository: EnvelopeRepository;
  private readonly transactionRepository: TransactionRepository;
  private readonly openingBalanceRepository: OpeningBalanceRepository;
  private readonly financeBoardService: FinanceBoardService;
  private readonly clock: Clock;

  constructor(
    envelopeRepository: EnvelopeRepository,
    transactionRepository: TransactionRepository,
    openingBalanceRepository: OpeningBalanceRepository,
    financeBoardService: FinanceBoardService,
    clock: Clock,
  ) {
    this.envelopeRepository = envelopeRepository;
    this.transactionRepository = transactionRepository;
    this.openingBalanceRepository = openingBalanceRepository;
    this.financeBoardService = financeBoardService;
    this.clock = clock;
  }

  async read(): Promise<FinanceResponse> {
    const [envelopes, transactions, openingBalanceInCents] = await Promise.all([
      this.envelopeRepository.list(),
      this.transactionRepository.list(),
      this.openingBalanceRepository.get(),
    ]);
    return this.financeBoardService.boardOf(
      { envelopes, transactions, openingBalanceInCents },
      this.clock.today(),
    );
  }

  /** BR-F05. */
  saveOpeningBalance(amountInCents: number): Promise<void> {
    return this.openingBalanceRepository.save(amountInCents);
  }
}
