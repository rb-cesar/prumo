import { Money } from "@prumo/shared/helpers/money";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import type { ChipView } from "@/app/components/atoms/chip";
import type { IconName } from "@/app/components/atoms/icon";
import { taskDueMapper } from "@/app/shared/task-due.mapper";
import { priorityLabel } from "@/app/shared/task-priority";
import { taskRowMapper } from "@/app/shared/task-row.mapper";

/* Como a tela mostra uma tarefa. */

type TaskFact = { icon: IconName; label: string; value: string };

/** As linhas do cartão: só o que a tarefa tem. */
function taskFacts(task: ListedTask, envelopes: readonly Envelope[], today: string): TaskFact[] {
  const { money, overdueDays } = task;
  const lateText =
    overdueDays === null ? "" : ` (${overdueDays} ${overdueDays === 1 ? "dia" : "dias"} de atraso)`;
  const facts: TaskFact[] = [
    {
      icon: "calendar",
      label: "Prazo",
      value: `${taskDueMapper.toText(task, today) ?? "Sem prazo"}${lateText}`,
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
  const closing = taskRowMapper.toClosingText(task, today);
  if (closing !== null) facts.push({ icon: "check", label: "Situação", value: closing });
  return facts;
}

function taskPageChips(task: ListedTask): ChipView[] {
  return [
    task.status === "open" ? { text: "Aberta", tone: "pos" } : { text: "Fechada", tone: "steel" },
    {
      text: `Prioridade ${priorityLabel(task.priority).toLowerCase()}`,
      tone: task.priority === "high" ? "near" : null,
    },
  ];
}

export const taskPageMapper = { toFacts: taskFacts, toChips: taskPageChips };
