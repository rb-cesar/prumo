import { Money } from "@prumo/shared/helpers/money";
import { taskDueText } from "@/app/shared/task-due";
import type { Task } from "@/schemas/task.schema";

export type PayableRowView = {
  id: string;
  title: string;
  dayText: string;
  amountText: string;
  direction: "expense" | "income";
};

/** BR-F10: as linhas de "A pagar e a receber"; `payables` já vem escolhido e em ordem. */
export function payableRowViews(payables: readonly Task[], today: string): PayableRowView[] {
  return payables.flatMap((task) =>
    task.money === null
      ? []
      : [
          {
            id: task.id,
            title: task.title,
            dayText: taskDueText(task, today) ?? "Sem prazo",
            amountText: Money.ofCents(task.money.amountInCents).format(),
            direction: task.money.direction,
          },
        ],
  );
}
