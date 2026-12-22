import { Money } from "@prumo/shared/helpers/money";
import type { EnvelopeStatus, EnvelopeSummary } from "@prumo/shared/schemas/finance.schema";
import type { ChipView } from "@/app/components/atoms/chip";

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
function envelopeRowView(summary: EnvelopeSummary): EnvelopeRowView {
  const { spentInCents, remainingInCents, status } = summary;
  const statusChip: ChipView =
    status === "over-budget"
      ? { text: `Estourou ${Money.ofCents(-remainingInCents).format()}`, tone: "neg" }
      : {
          text: `Restam ${Money.ofCents(remainingInCents).format()}`,
          tone: status === "near-limit" ? "near" : null,
        };

  return {
    id: summary.id,
    name: summary.name,
    isFixed: summary.isFixed,
    spentText: Money.ofCents(spentInCents).formatWhole(),
    budgetText: Money.ofCents(summary.budgetInCents).formatWhole(),
    fillRatio: Math.min(1, spentInCents / summary.budgetInCents),
    status,
    statusChip,
  };
}

export const envelopeRowMapper = { toView: envelopeRowView };
