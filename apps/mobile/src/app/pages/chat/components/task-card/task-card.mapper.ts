import { Money } from "@prumo/shared/helpers/money";
import type {
  EvaluatedTaskCard,
  TaskCard,
  TaskCardProblem,
} from "@prumo/shared/schemas/chat.schema";
import { taskMapper } from "@/app/shared/task.mapper";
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
    placement: TaskCard["placement"];
    isDone: boolean;
    amountText: string;
    direction: TaskCard["direction"];
  };
  /** Já feita: grava concluída. */
  isDone: boolean;
  /** "Hoje · 20:30 · Backlog" */
  detailText: string;
  /** "R$ 120,00", ou `null` quando a tarefa não tem valor. */
  formattedAmount: string | null;
  isMarked: boolean;
  isBlocked: boolean;
  /** "Falta resolver: escreva o que precisa ser feito." */
  blockingText: string | null;
  /** A nota informativa do backlog. Não bloqueia nem desmarca. */
  backlogNoteText: string | null;
  /** "29 nov a 5 dez": o ciclo em que a tarefa entra se for para o ciclo. */
  cycleLabel: string;
};

const PROBLEM_TEXTS: Partial<Record<TaskCardProblem, string>> = {
  "title-required": "escreva o que precisa ser feito",
  "invalid-amount": "o valor não parece certo",
  "amount-not-a-number": "o valor não parece certo",
  "invalid-date": "a data não parece certa",
  "invalid-time": "o horário não parece certo",
  "time-needs-due-date": "escolha um prazo para usar o horário",
};

/** "Hoje · 20:30 · Backlog". Já feita: "Já feita · Ontem · Ciclo 29 nov a 5 dez". */
function detailTextOf(isDone: boolean, dueText: string | null, placementText: string): string {
  const parts = [isDone ? "Já feita" : null, dueText, placementText];
  return parts.filter((part) => part !== null).join(" · ");
}

/**
 * A nota do cartão quando a tarefa vai para o backlog. É informativa: não desmarca nem bloqueia.
 */
function backlogNoteOf({ placement, isDueSoon }: EvaluatedTaskCard): string | null {
  if (placement === "cycle") return null;
  return isDueSoon
    ? "Vai para o backlog, mas aparece em Hoje por causa do prazo."
    : "Vai para o backlog e não aparece em Hoje até você puxá-la para o ciclo.";
}

function dueTextOf(card: EvaluatedTaskCard, today: string): string | null {
  if (card.problem !== null) return null;
  const due = { dueDate: card.dueDate || null, dueTime: card.dueTime || null };
  return taskMapper.toDueText(due, today) ?? "Sem prazo";
}

function toView(card: EvaluatedTaskCard, today: string): TaskCardView {
  const { cycleLabel } = card;
  const placementText = card.placement === "cycle" ? `Ciclo ${cycleLabel}` : "Backlog";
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
      placement: card.placement,
      isDone: card.isDone,
      amountText: card.amountText,
      direction: card.direction,
    },
    isDone: card.isDone,
    detailText: detailTextOf(card.isDone, dueTextOf(card, today), placementText),
    formattedAmount: amountInCents === null ? null : Money.ofCents(amountInCents).format(),
    isMarked: card.isMarked,
    isBlocked: card.problem !== null,
    blockingText:
      card.problem === null ? null : `Falta resolver: ${problemText ?? "confira os campos"}.`,
    backlogNoteText: backlogNoteOf(card),
    cycleLabel,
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
