import { useState } from "react";
import { envelopeRowView } from "@/app/pages/money/components/envelope-row";
import { entryDayGroups, pendingRows } from "@/app/pages/money/components/money-row";
import { joinedStatus } from "@/app/shared/screen-status";
import { type FinanceBoard, useFinanceController } from "@/controllers/finance.controller";
import { useMilestoneController } from "@/controllers/milestone.controller";
import { describeMonth } from "@/helpers/day-labels";
import { Money } from "@/helpers/money";
import { heroView, summaryView } from "./money-view";

export function useMoneyPage() {
  const [envelopeFilterId, setEnvelopeFilterId] = useState<string | null>(null);
  const [openSheet, setOpenSheet] = useState<"expense" | "opening-balance" | null>(null);
  const finance = useFinanceController(envelopeFilterId);
  const milestones = useMilestoneController();
  const status = joinedStatus(finance.status, milestones.status);

  function buildView(board: FinanceBoard) {
    const { today } = board;
    return {
      /** "Dezembro de 2026" */
      monthText: describeMonth(today),
      hero: heroView(board.everyday),
      summary: summaryView(board),
      needsOpeningBalance: board.needsOpeningBalance,
      pendingRows: pendingRows(board.openTasks, milestones.milestones, today),
      envelopes: board.envelopes.map(envelopeRowView),
      /** `null` quando toda despesa do mês está num envelope. */
      withoutEnvelopeText:
        board.expenseWithoutEnvelopeInCents === 0
          ? null
          : Money.ofCents(board.expenseWithoutEnvelopeInCents).format(),
      /** O nome do envelope que filtra o que foi pago; `null` mostra tudo. */
      filterName:
        board.envelopes.find(({ envelope }) => envelope.id === envelopeFilterId)?.envelope.name ??
        null,
      dayGroups: entryDayGroups(board.entries, finance.envelopes, today),
    };
  }

  return {
    state: { status, openSheet, envelopeFilterId },
    /** `null` enquanto carrega ou se não carregou. */
    view: status !== "ready" || finance.board === null ? null : buildView(finance.board),
    controls: {
      /** Tocar no envelope filtra a lista; tocar de novo limpa o filtro (BR-F09). */
      toggleEnvelopeFilter: (envelopeId: string) =>
        setEnvelopeFilterId((current) => (current === envelopeId ? null : envelopeId)),
      openExpenseForm: () => setOpenSheet("expense"),
      openOpeningBalance: () => setOpenSheet("opening-balance"),
      closeSheet: () => setOpenSheet(null),
    },
  };
}
