import type {
  ChatMessageResponse,
  ChatPlan,
  EvaluatedExpenseCard,
  EvaluatedTaskCard,
} from "@prumo/shared/schemas/chat.schema";
import { groceries, housing } from "./finances";
import { today } from "./freeze-day";

export function expenseCard(overrides: Partial<EvaluatedExpenseCard> = {}): EvaluatedExpenseCard {
  return {
    id: "expense-1",
    description: "Mercado",
    amountText: "45,00",
    amountInCents: 4500,
    envelopeId: "groceries",
    envelope: groceries,
    suggestedEnvelopeId: "groceries",
    isMarked: true,
    wasUnmarkedByNewAlert: false,
    blocking: [],
    attention: [],
    envelopeTotalAfterInCents: 4500,
    ...overrides,
  };
}

export function taskCard(overrides: Partial<EvaluatedTaskCard> = {}): EvaluatedTaskCard {
  return {
    id: "task-1",
    sourceText: "ligar pro banco",
    title: "Ligar pro banco",
    dueDate: "",
    dueTime: "",
    priority: "medium",
    placement: "backlog",
    isDone: false,
    amountText: "",
    direction: "expense",
    isMarked: true,
    problem: null,
    amountInCents: null,
    isDueSoon: false,
    cycleLabel: "8 a 14 nov",
    ...overrides,
  };
}

type Answered = {
  requestId?: string;
  phrase?: string;
  expenses?: EvaluatedExpenseCard[];
  tasks?: EvaluatedTaskCard[];
  unsupportedPieces?: string[];
};

/** O plano e como ele aparece, do jeito que a API devolve. */
export function chatAnswer({
  requestId = "request-1",
  phrase = "paguei 45 no mercado",
  expenses = [],
  tasks = [],
  unsupportedPieces = [],
}: Answered = {}): ChatMessageResponse {
  const cards = [...expenses, ...tasks];
  const plan: ChatPlan = {
    requests: [{ requestId, phrase, cardIds: cards.map((card) => card.id) }],
    expenses: expenses.map((card) => ({
      id: card.id,
      description: card.description,
      amountText: card.amountText,
      envelopeId: card.envelopeId,
      suggestedEnvelopeId: card.suggestedEnvelopeId,
      saidAnotherDay: false,
      isMarked: card.isMarked,
      seenAttention: [],
      wasUnmarkedByNewAlert: false,
    })),
    tasks,
    writtenAmounts: [],
    unsupportedPieces,
  };
  return {
    plan,
    board: {
      today,
      envelopes: [housing, groceries],
      phrases: [phrase],
      expenses,
      tasks,
      cardCount: cards.length,
      markedCount: cards.filter((card) => card.isMarked).length,
      unsupportedPieces,
      amountsLeftOut: [],
    },
    notice: null,
    engine: "rules",
  };
}
