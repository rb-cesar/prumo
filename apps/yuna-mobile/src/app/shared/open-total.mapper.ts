import { Money } from "@prumo/shared/helpers/money";
import type { ListedTask, MoneyDirection } from "@prumo/shared/schemas/task.schema";

/** O que ainda falta pagar ou receber, somando as tarefas abertas da lista. */
function toText(tasks: readonly ListedTask[], direction: MoneyDirection): string {
  const cents = tasks
    .filter((task) => task.status === "open" && task.money?.direction === direction)
    .reduce((total, task) => total + (task.money?.amountInCents ?? 0), 0);
  return Money.ofCents(cents).formatWhole();
}

export const openTotalMapper = { toText };
