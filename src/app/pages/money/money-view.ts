import type { EverydayBudget, FinanceBoard } from "@/controllers/finance.controller";
import { Money } from "@/helpers/money";

/* Como a tela mostra o dia a dia e o resumo do mês. */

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

/** O que entrou, o que saiu e o que há na conta. */
export function summaryView(board: FinanceBoard) {
  const whole = (cents: number) => Money.ofCents(cents).formatWhole();
  return [
    { label: "Entrou no mês", text: whole(board.incomeInCents) },
    { label: "Saiu no mês", text: whole(board.expenseInCents) },
    { label: "Saldo em conta", text: whole(board.accountBalanceInCents) },
  ];
}
