import { Money } from "@prumo/shared/helpers/money";
import type { EnvelopeStatus, EnvelopeSummary } from "@prumo/shared/schemas/finance.schema";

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
function toView(envelope: EnvelopeSummary): EnvelopeRowView {
  const { spentInCents, remainingInCents, status } = envelope;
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

export const envelopeRowMapper = { toView };
