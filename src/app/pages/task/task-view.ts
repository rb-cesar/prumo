import type { ChipView } from "@/app/components/atoms/chip";
import type { IconName } from "@/app/components/atoms/icon";
import { taskDueText } from "@/app/shared/task-due";
import { priorityLabel } from "@/app/shared/task-priority";
import { closingText } from "@/app/shared/task-row";
import type { DatedTask } from "@/controllers/task.controller";
import { Money } from "@/helpers/money";
import type { Envelope } from "@/schemas/envelope.schema";

/* Como a tela mostra uma tarefa. */

type TaskFact = { icon: IconName; label: string; value: string };

/** As linhas do cartão: só o que a tarefa tem. */
export function taskFacts(
  task: DatedTask,
  envelopes: readonly Envelope[],
  today: string,
): TaskFact[] {
  const { money, overdueDays } = task;
  const lateText =
    overdueDays === null ? "" : ` (${overdueDays} ${overdueDays === 1 ? "dia" : "dias"} de atraso)`;
  const facts: TaskFact[] = [
    {
      icon: "calendar",
      label: "Prazo",
      value: `${taskDueText(task, today) ?? "Sem prazo"}${lateText}`,
    },
  ];
  if (money !== null) {
    facts.push({
      icon: "money",
      label: money.direction === "income" ? "Receita" : "Despesa",
      value: Money.ofCents(money.amountInCents).format(),
    });
  }
  if (money?.direction === "expense") {
    const envelope = envelopes.find(({ id }) => id === money.envelopeId);
    facts.push({ icon: "tasks", label: "Envelope", value: envelope?.name ?? "Sem envelope" });
  }
  const closing = closingText(task, today);
  if (closing !== null) facts.push({ icon: "check", label: "Situação", value: closing });
  return facts;
}

export function taskPageChips(task: DatedTask): ChipView[] {
  return [
    task.status === "open" ? { text: "Aberta", tone: "pos" } : { text: "Fechada", tone: "steel" },
    {
      text: `Prioridade ${priorityLabel(task.priority).toLowerCase()}`,
      tone: task.priority === "high" ? "near" : null,
    },
  ];
}
