import { describeMonth } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { FinanceResponse } from "@prumo/shared/schemas/finance.schema";
import { useState } from "react";
import { envelopeRowMapper } from "@/app/pages/money/components/envelope-row";
import { moneyRowMapper } from "@/app/pages/money/components/money-row";
import { joinedStatus } from "@/app/shared/screen-status";
import { useFinanceQueries } from "@/queries/finance.queries";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { moneyPageMapper } from "./money-page.mapper";

export function useMoneyPage() {
  const [envelopeFilterId, setEnvelopeFilterId] = useState<string | null>(null);
  const [openSheet, setOpenSheet] = useState<"expense" | "opening-balance" | null>(null);
  const finance = useFinanceQueries();
  const milestones = useMilestoneQueries();
  const tasks = useTaskQueries();
  const status = joinedStatus(finance.status, milestones.status, tasks.status);

  function buildView(board: FinanceResponse) {
    /** BR-F09: tocar num envelope deixa só o que saiu dele. */
    const entries =
      envelopeFilterId === null
        ? board.entries
        : board.entries.filter((entry) => entry.envelopeId === envelopeFilterId);
    const { today } = board;
    return {
      /** "Dezembro de 2026" */
      monthText: describeMonth(today),
      hero: moneyPageMapper.toHero(board.everyday),
      summary: moneyPageMapper.toSummary(board),
      needsOpeningBalance: board.needsOpeningBalance,
      pendingRows: moneyRowMapper.toPendingRows(
        tasks.matching("money"),
        milestones.milestones,
        today,
      ),
      envelopes: board.envelopes.map(envelopeRowMapper.toView),
      /** `null` quando toda despesa do mês está num envelope. */
      withoutEnvelopeText:
        board.expenseWithoutEnvelopeInCents === 0
          ? null
          : Money.ofCents(board.expenseWithoutEnvelopeInCents).format(),
      /** O nome do envelope que filtra o que foi pago; `null` mostra tudo. */
      filterName: board.envelopes.find(({ id }) => id === envelopeFilterId)?.name ?? null,
      dayGroups: moneyRowMapper.toDayGroups(entries, finance.envelopes, today),
    };
  }

  return {
    state: { status, openSheet, envelopeFilterId },
    /** `null` enquanto carrega ou se não carregou. */
    view: status !== "ready" || finance.finances === null ? null : buildView(finance.finances),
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
