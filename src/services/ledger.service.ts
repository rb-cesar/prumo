import { monthOf } from "../helpers/iso-date";
import type { Envelope } from "../schemas/envelope.schema";
import type { MoneyDirection, Task } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";

/** Em "perto do limite" a partir de 85% do valor gasto. */
const NEAR_LIMIT_PERCENT = 85;

export type EnvelopeStatus = "ok" | "near-limit" | "over-budget";

/** O que foi pago ou recebido: uma tarefa fechada que tem valor. */
export type LedgerEntry = Readonly<{
  taskId: string;
  title: string;
  direction: MoneyDirection;
  amountInCents: number;
  /** O dia em que a tarefa foi fechada. */
  date: string;
  envelopeId: string | null;
}>;

/**
 * Os recortes e as contas sobre o que já foi pago e recebido (BR-F04, BR-F05 e BR-F09). Cada recorte
 * devolve outra lista, na mesma ordem.
 */
export class LedgerService extends ServiceBase {
  // ------------------------------------------------------------ recortes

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

  ofEnvelope(entries: readonly LedgerEntry[], envelopeId: string): LedgerEntry[] {
    return entries.filter((entry) => entry.envelopeId === envelopeId);
  }

  // ------------------------------------------------------------ contas

  totalInCents(entries: readonly LedgerEntry[], direction: MoneyDirection): number {
    return entries
      .filter((entry) => entry.direction === direction)
      .reduce((total, entry) => total + entry.amountInCents, 0);
  }

  /** BR-F04: gasto de um envelope no mês. */
  spentInEnvelope(entries: readonly LedgerEntry[], envelopeId: string, month: string): number {
    return this.totalInCents(this.ofEnvelope(this.inMonth(entries, month), envelopeId), "expense");
  }

  /** BR-F05: saldo inicial mais tudo que entrou, menos tudo que saiu, sem reiniciar por mês. */
  accountBalanceInCents(entries: readonly LedgerEntry[], openingBalanceInCents: number): number {
    return (
      openingBalanceInCents +
      this.totalInCents(entries, "income") -
      this.totalInCents(entries, "expense")
    );
  }

  // ------------------------------------------------------------ envelope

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
