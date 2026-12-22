import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { EnvelopeStatus, LedgerEntry } from "@prumo/shared/schemas/finance.schema";
import type { MoneyDirection, Task } from "@prumo/shared/schemas/task.schema";

/** Em "perto do limite" a partir de 85% do valor gasto. */
const NEAR_LIMIT_PERCENT = 85;

/** As contas sobre o que já foi pago e recebido (BR-F04, BR-F05 e BR-F09). */
export class LedgerService {
  /** Uma entrada para cada tarefa fechada que tem valor. */
  entriesOf(tasks: readonly Task[]): LedgerEntry[] {
    return tasks.flatMap(({ id, title, money, closedDate }) =>
      money === null || closedDate === null
        ? []
        : [{ taskId: id, title, date: closedDate, ...money }],
    );
  }

  inMonth(entries: readonly LedgerEntry[], month: string): LedgerEntry[] {
    return entries.filter((entry) => monthOf(entry.date) === month);
  }

  totalInCents(entries: readonly LedgerEntry[], direction: MoneyDirection): number {
    return entries
      .filter((entry) => entry.direction === direction)
      .reduce((total, entry) => total + entry.amountInCents, 0);
  }

  /** BR-F04: gasto de um envelope no mês. */
  spentInEnvelope(entries: readonly LedgerEntry[], envelopeId: string, month: string): number {
    const inEnvelope = entries.filter((entry) => entry.envelopeId === envelopeId);
    return this.totalInCents(this.inMonth(inEnvelope, month), "expense");
  }

  /** BR-F05. Não zera na virada do mês. */
  accountBalanceInCents(entries: readonly LedgerEntry[], openingBalanceInCents: number): number {
    return (
      openingBalanceInCents +
      this.totalInCents(entries, "income") -
      this.totalInCents(entries, "expense")
    );
  }

  /** Quanto ainda cabe no envelope; negativo quando estourou. */
  remainingInEnvelope(envelope: Envelope, spentInCents: number): number {
    return envelope.budgetInCents - spentInCents;
  }

  /** BR-F04: estourado só quando passa do valor; gastar exatamente o valor é "perto do limite". */
  envelopeStatus(envelope: Envelope, spentInCents: number): EnvelopeStatus {
    if (spentInCents > envelope.budgetInCents) return "over-budget";
    if (spentInCents * 100 >= envelope.budgetInCents * NEAR_LIMIT_PERCENT) return "near-limit";
    return "ok";
  }
}
