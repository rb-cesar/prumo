import { useState } from "react";
import type { AmountView } from "@/app/components/molecules/list-row";
import { envelopeRowView } from "@/app/pages/money/components/envelope-row";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskDueText } from "@/app/shared/task-due";
import {
  type EverydayBudget,
  type FinanceBoard,
  type LedgerEntry,
  useFinanceController,
} from "@/controllers/finance.controller";
import { useMilestoneController } from "@/controllers/milestone.controller";
import type { DatedTask } from "@/controllers/task.controller";
import { describeDay, describeMonth } from "@/helpers/day-labels";
import { Money } from "@/helpers/money";
import type { Envelope } from "@/schemas/envelope.schema";
import type { Milestone } from "@/schemas/milestone.schema";

/** Uma linha que leva à tarefa de onde o valor vem. */
export type MoneyRowView = { taskId: string; title: string; detail: string; amount: AmountView };

export type EntryDayGroup = { dayText: string; rows: MoneyRowView[] };

/** BR-F06 a BR-F08: quanto dá para gastar hoje e o que sobra no mês. */
export function heroView(budget: EverydayBudget) {
  const daysText = `${budget.daysLeftInMonth} ${budget.daysLeftInMonth === 1 ? "dia" : "dias"}`;
  return {
    allowanceText: Money.ofCents(budget.allowancePerDayInCents).format(),
    detailText: budget.hasRoomToSpend
      ? `${Money.ofCents(budget.remainingInCents).formatWhole()} livres para ${daysText}`
      : "O dia a dia já passou do orçamento deste mês.",
  };
}

/** As tarefas abertas com valor: "Reforma do quarto, Amanhã". */
export function pendingRows(
  tasks: readonly DatedTask[],
  milestones: readonly Milestone[],
  today: string,
): MoneyRowView[] {
  return tasks.flatMap((task) => {
    if (task.money === null) return [];
    const milestone = milestones.find(({ id }) => id === task.milestoneId);
    const dueText = taskDueText(task, today) ?? "Sem prazo";
    const isIncome = task.money.direction === "income";
    return [
      {
        taskId: task.id,
        title: task.title,
        detail: [milestone?.title, task.overdueDays === null ? dueText : `${dueText}, atrasada`]
          .filter((part) => part !== undefined)
          .join(", "),
        amount: {
          text: Money.ofCents(task.money.amountInCents).format(),
          label: isIncome ? "a receber" : "a pagar",
          isIncome,
        },
      },
    ];
  });
}

/** BR-F09: o que foi pago e recebido, por dia; `entries` já vem do mais novo para o mais antigo. */
export function entryDayGroups(
  entries: readonly LedgerEntry[],
  envelopes: readonly Envelope[],
  today: string,
): EntryDayGroup[] {
  const groups = new Map<string, MoneyRowView[]>();
  for (const { taskId, title, date, direction, amountInCents, envelopeId } of entries) {
    const isIncome = direction === "income";
    const envelopeName = envelopes.find(({ id }) => id === envelopeId)?.name ?? "Sem envelope";
    const row: MoneyRowView = {
      taskId,
      title,
      detail: isIncome ? "Receita" : envelopeName,
      amount: {
        text: Money.ofCents(amountInCents).format(),
        label: isIncome ? "recebido" : "pago",
        isIncome,
      },
    };
    groups.set(date, [...(groups.get(date) ?? []), row]);
  }
  return [...groups].map(([date, rows]) => ({ dayText: describeDay(date, today), rows }));
}

function summaryView(board: FinanceBoard) {
  const whole = (cents: number) => Money.ofCents(cents).formatWhole();
  return [
    { label: "Entrou no mês", text: whole(board.incomeInCents) },
    { label: "Saiu no mês", text: whole(board.expenseInCents) },
    { label: "Saldo em conta", text: whole(board.accountBalanceInCents) },
  ];
}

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
