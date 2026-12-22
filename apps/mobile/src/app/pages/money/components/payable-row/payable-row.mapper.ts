import { Money } from "@prumo/shared/helpers/money";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import { taskMapper } from "@/app/shared/task.mapper";

export type PayableRowView = {
  id: string;
  title: string;
  dayText: string;
  amountText: string;
  direction: "expense" | "income";
};

/** BR-F10: as tarefas abertas com valor, na ordem recebida (por prazo). */
function toViews(tasks: readonly ListedTask[], today: string): PayableRowView[] {
  return tasks.flatMap((task) =>
    task.money === null || task.stage === "done"
      ? []
      : [
          {
            id: task.id,
            title: task.title,
            dayText: taskMapper.toDueText(task, today) ?? "Sem prazo",
            amountText: Money.ofCents(task.money.amountInCents).format(),
            direction: task.money.direction,
          },
        ],
  );
}

export const payableRowMapper = { toViews };
