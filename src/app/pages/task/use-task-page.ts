import { useState } from "react";
import { useParams } from "react-router-dom";
import type { ChipView } from "@/app/components/atoms/chip";
import type { IconName } from "@/app/components/atoms/icon";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskDueText } from "@/app/shared/task-due";
import { closingText, PRIORITY_OPTIONS } from "@/app/shared/task-row";
import { useFinanceController } from "@/controllers/finance.controller";
import { useMilestoneController } from "@/controllers/milestone.controller";
import { type DatedTask, useTaskController } from "@/controllers/task.controller";
import { Money } from "@/helpers/money";
import type { Envelope } from "@/schemas/envelope.schema";

export type TaskFact = { icon: IconName; label: string; value: string };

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
  const priority = PRIORITY_OPTIONS.find(({ value }) => value === task.priority)?.label ?? "";
  return [
    task.status === "open" ? { text: "Aberta", tone: "pos" } : { text: "Fechada", tone: "steel" },
    {
      text: `Prioridade ${priority.toLowerCase()}`,
      tone: task.priority === "high" ? "near" : null,
    },
  ];
}

export function useTaskPage() {
  const { taskId = "" } = useParams();
  const tasks = useTaskController();
  const milestones = useMilestoneController();
  const finance = useFinanceController();
  const [isFormOpen, setIsFormOpen] = useState(false);

  const status = joinedStatus(tasks.status, milestones.status, finance.status);
  const task = status === "ready" ? tasks.detailOf(taskId) : null;

  return {
    state: { status, isFormOpen },
    /** `null` enquanto carrega, se não carregou ou se a tarefa não existe. */
    view:
      task === null
        ? null
        : {
            task,
            today: tasks.today,
            title: task.title,
            isClosed: task.status === "closed",
            milestoneTitle:
              milestones.milestones.find(({ id }) => id === task.milestoneId)?.title ??
              "Sem milestone",
            chips: taskPageChips(task),
            facts: taskFacts(task, finance.envelopes, tasks.today),
          },
    controls: { openForm: () => setIsFormOpen(true), closeForm: () => setIsFormOpen(false) },
    actions: {
      toggleClosed(): void {
        void (task?.status === "closed" ? tasks.reopen(taskId) : tasks.close(taskId));
      },
    },
  };
}
