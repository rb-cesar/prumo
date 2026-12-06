import { taskDueText } from "@/app/shared/task-due";
import { Money } from "@/helpers/money";
import type { Task } from "@/schemas/task.schema";

export type PayableRowView = {
  id: string;
  title: string;
  dayText: string;
  amountText: string;
  direction: "expense" | "income";
};

/** BR-F10: as tarefas abertas que têm valor, por prazo; as sem prazo por último. */
export function payableRowViews(tasks: readonly Task[], today: string): PayableRowView[] {
  return tasks
    .filter((task) => task.stage !== "done")
    .sort((first, second) => (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9"))
    .flatMap((task) =>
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
