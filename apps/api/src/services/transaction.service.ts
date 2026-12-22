import type {
  CreateTransactionRequest,
  TransactionRefusal,
} from "@prumo/shared/schemas/transaction.schema";
import { NotFoundError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import type { EnvelopeRepository } from "../repositories/envelope.repository.ts";
import type { TransactionRepository } from "../repositories/transaction.repository.ts";

/** O que se faz com os gastos e as entradas. */
export class TransactionService {
  private readonly transactionRepository: TransactionRepository;
  private readonly envelopeRepository: EnvelopeRepository;
  private readonly clock: Clock;

  constructor(
    transactionRepository: TransactionRepository,
    envelopeRepository: EnvelopeRepository,
    clock: Clock,
  ) {
    this.transactionRepository = transactionRepository;
    this.envelopeRepository = envelopeRepository;
    this.clock = clock;
  }

  /** BR-F03: o lançamento tem a data de hoje. */
  async create(request: CreateTransactionRequest): Promise<void> {
    const envelopeId = request.kind === "expense" ? request.envelopeId : null;
    if (envelopeId !== null) await this.requireEnvelope(envelopeId);
    await this.transactionRepository.save({
      id: request.id,
      kind: request.kind,
      description: request.description,
      amountInCents: request.amountInCents,
      date: this.clock.today(),
      envelopeId,
      goalId: null,
      taskId: null,
    });
  }

  remove(transactionId: string): Promise<void> {
    return this.transactionRepository.remove(transactionId);
  }

  private async requireEnvelope(envelopeId: string): Promise<void> {
    const envelopes = await this.envelopeRepository.list();
    if (!envelopes.some((envelope) => envelope.id === envelopeId)) {
      throw new NotFoundError<TransactionRefusal>("envelope-not-found");
    }
  }
}
