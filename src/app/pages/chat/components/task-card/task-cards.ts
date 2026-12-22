import { taskDueText } from "@/app/shared/task-due";
import type { EvaluatedTaskCard } from "@/controllers/chat.controller";
import { Money } from "@/helpers/money";
import type { MoneyDirection, TaskPriority } from "@/schemas/task.schema";
import type { TaskCardProblem } from "@/schemas/task-plan.schema";

export type TaskCardView = {
  id: string;
  /** O título, ou "Tarefa" enquanto não há um. */
  title: string;
  /** O que a pessoa disse, quando o título é outro; senão `null`. */
  sourceText: string | null;
  /** Os campos como estão, para os controles do cartão. */
  fields: {
    title: string;
    dueDate: string;
    dueTime: string;
    priority: TaskPriority;
    isDone: boolean;
    amountText: string;
    direction: MoneyDirection;
  };
  /** Já feita: grava fechada. */
  isDone: boolean;
  /** "Hoje · 20:30" */
  detailText: string;
  /** "R$ 120,00", ou `null` quando a tarefa não tem valor. */
  formattedAmount: string | null;
  isMarked: boolean;
  isBlocked: boolean;
  /** "Falta resolver: escreva o que precisa ser feito." */
  blockingText: string | null;
};

const PROBLEM_TEXTS: Partial<Record<TaskCardProblem, string>> = {
  "title-required": "escreva o que precisa ser feito",
  "invalid-amount": "o valor não parece certo",
  "amount-not-a-number": "o valor não parece certo",
  "invalid-date": "a data não parece certa",
  "invalid-time": "o horário não parece certo",
  "time-needs-due-date": "escolha um prazo para usar o horário",
};

/** "Hoje · 20:30". Já feita: "Já feita · Ontem". */
function detailTextOf(isDone: boolean, dueText: string | null): string {
  return [isDone ? "Já feita" : null, dueText].filter((part) => part !== null).join(" · ");
}

function taskCardView(card: EvaluatedTaskCard, today: string): TaskCardView {
  const dueText = card.task === null ? null : (taskDueText(card.task, today) ?? "Sem prazo");
  const amountInCents = card.task?.money?.amountInCents ?? null;
  const problemText = card.problem === null ? null : PROBLEM_TEXTS[card.problem];

  return {
    id: card.id,
    title: card.title.trim() === "" ? "Tarefa" : card.title.trim(),
    sourceText: card.sourceText === card.title.trim() ? null : card.sourceText,
    fields: {
      title: card.title,
      dueDate: card.dueDate,
      dueTime: card.dueTime,
      priority: card.priority,
      isDone: card.isDone,
      amountText: card.amountText,
      direction: card.direction,
    },
    isDone: card.isDone,
    detailText: detailTextOf(card.isDone, dueText),
    formattedAmount: amountInCents === null ? null : Money.ofCents(amountInCents).format(),
    isMarked: card.isMarked,
    isBlocked: card.problem !== null,
    blockingText:
      card.problem === null ? null : `Falta resolver: ${problemText ?? "confira os campos"}.`,
  };
}

/** Os cartões de tarefa do plano como a tela do Chat os mostra. */
export function taskCardViews(cards: readonly EvaluatedTaskCard[], today: string): TaskCardView[] {
  return cards.map((card) => taskCardView(card, today));
}
