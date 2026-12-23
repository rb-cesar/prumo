import { Money } from "@prumo/shared/helpers/money";
import type {
  EvaluatedTaskCard,
  TaskCard,
  TaskCardProblem,
} from "@prumo/shared/schemas/chat.schema";
import { taskDueMapper } from "@/app/shared/task-due.mapper";
import type { CardEdit } from "@/stores/chat.store";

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
    priority: TaskCard["priority"];
    isDone: boolean;
    amountText: string;
    direction: TaskCard["direction"];
  };
  /** Já feita: grava concluída. */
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

function dueTextOf(card: EvaluatedTaskCard, today: string): string | null {
  if (card.problem !== null) return null;
  const due = { dueDate: card.dueDate || null, dueTime: card.dueTime || null };
  return taskDueMapper.toText(due, today) ?? "Sem prazo";
}

function toView(card: EvaluatedTaskCard, today: string): TaskCardView {
  const { amountInCents } = card;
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
    detailText: detailTextOf(card.isDone, dueTextOf(card, today)),
    formattedAmount: amountInCents === null ? null : Money.ofCents(amountInCents).format(),
    isMarked: card.isMarked,
    isBlocked: card.problem !== null,
    blockingText:
      card.problem === null ? null : `Falta resolver: ${problemText ?? "confira os campos"}.`,
  };
}

/** O que está sendo digitado aparece antes de a API responder. */
function toViews(
  cards: readonly EvaluatedTaskCard[],
  today: string,
  edits: Record<string, CardEdit>,
): TaskCardView[] {
  return cards.map((card) => {
    const { envelopeId: _ignored, ...edit } = edits[card.id] ?? {};
    return toView({ ...card, ...edit }, today);
  });
}

export const taskCardMapper = { toViews };
