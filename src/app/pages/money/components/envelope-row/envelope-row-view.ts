import { Money } from "@/helpers/money";
import type { Envelope } from "@/schemas/envelope.schema";
import type { Transaction } from "@/schemas/transaction.schema";
import { type EnvelopeStatus, LedgerService } from "@/services/ledger.service";

const ledgerService = new LedgerService();

export type ChipView = { text: string; tone: "neg" | "near" | null };

export type EnvelopeRowView = {
  id: string;
  name: string;
  isFixed: boolean;
  spentText: string;
  budgetText: string;
  /** De 0 a 1: o quanto da barra fica preenchido (estourado enche a barra). */
  fillRatio: number;
  status: EnvelopeStatus;
  statusChip: ChipView;
};

/** BR-F04: a linha de um envelope, com o gasto do mês, a barra e a situação. */
export function envelopeRowView(
  envelope: Envelope,
  transactions: readonly Transaction[],
  month: string,
): EnvelopeRowView {
  const spentInCents = ledgerService.spentInEnvelope(transactions, envelope.id, month);
  const status = ledgerService.envelopeStatus(envelope, spentInCents);
  const remainingInCents = ledgerService.remainingInEnvelope(envelope, spentInCents);
  const statusChip: ChipView =
    status === "over-budget"
      ? { text: `Estourou ${Money.ofCents(-remainingInCents).format()}`, tone: "neg" }
      : {
          text: `Restam ${Money.ofCents(remainingInCents).format()}`,
          tone: status === "near-limit" ? "near" : null,
        };

  return {
    id: envelope.id,
    name: envelope.name,
    isFixed: envelope.isFixed,
    spentText: Money.ofCents(spentInCents).formatWhole(),
    budgetText: Money.ofCents(envelope.budgetInCents).formatWhole(),
    fillRatio: Math.min(1, spentInCents / envelope.budgetInCents),
    status,
    statusChip,
  };
}
