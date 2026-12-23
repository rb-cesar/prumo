// Monta o gabarito de uma frase do chat: o que a IA propôs, corrigido pelo que a pessoa deixou nos cartões.
import type { TrainingPhrase } from "@prumo/shared/schemas/training.schema";
import { daysBetween } from "../../../../../doc/experiments/ia-local/gastos/treino/calendario.mjs";
import type { Item, Phrase } from "../../shared/phrases.ts";

type Proposed = Record<string, unknown>;

const text = (value: unknown) => (typeof value === "string" ? value : "");
const reais = (cents: unknown) => (typeof cents === "number" && cents > 0 ? cents / 100 : null);

const BLANK = {
  description: "",
  amount: null,
  envelopeName: null,
  days: null,
  time: null,
  direction: null,
  done: null,
};

export function itemFromProposal(proposed: Proposed): Item {
  const sourceText = text(proposed.sourceText);
  if (proposed.action === "createExpense") {
    return {
      ...BLANK,
      sourceText,
      action: "createExpense",
      description: text(proposed.description),
      amount: reais(proposed.amountInCents),
      envelopeName: text(proposed.envelopeName) || null,
    };
  }
  if (proposed.action === "createTask") {
    const amount = reais(proposed.amountInCents);
    const direction = proposed.direction === "income" ? "income" : "expense";
    return {
      ...BLANK,
      sourceText,
      action: "createTask",
      description: text(proposed.title),
      amount,
      days: typeof proposed.days === "number" ? proposed.days : null,
      time: text(proposed.time) || null,
      direction: amount === null ? null : direction,
      done: proposed.done === true,
    };
  }
  return { ...BLANK, sourceText, action: "unsupported" };
}

function proposalsOf(reply: unknown): Proposed[] {
  const items = (reply as { items?: unknown } | null)?.items;
  return Array.isArray(items) ? items.filter((item) => item && typeof item === "object") : [];
}

export function phraseFromChat({ id, phrase, sentOn, reply, review }: TrainingPhrase): Phrase {
  let expense = 0;
  let task = 0;
  let unreviewedTask = false;
  const itens = proposalsOf(reply).map((proposed): Item => {
    const item = itemFromProposal(proposed);
    if (item.action === "createExpense") {
      const card = review?.cards[expense++];
      if (!card) return item;
      const { description, amountInCents, envelopeName } = card;
      return { ...item, description, amount: reais(amountInCents), envelopeName };
    }
    if (item.action === "createTask") {
      const card = review?.tasks?.[task++];
      if (!card) {
        unreviewedTask = true;
        return item;
      }
      const amount = reais(card.amountInCents);
      return {
        ...item,
        description: card.title,
        amount,
        days: card.dueDate ? daysBetween(sentOn, card.dueDate) : null,
        time: card.dueTime || null,
        direction: amount === null ? null : card.direction,
        done: card.isDone,
      };
    }
    return item;
  });

  const cards = [...(review?.cards ?? []), ...(review?.tasks ?? [])];
  const hint =
    itens.length === 0
      ? "A IA não respondeu nada: preencha."
      : review?.outcome !== "confirmed"
        ? "Não foi confirmada no chat: confira tudo."
        : unreviewedTask
          ? "A correção da tarefa não foi guardada: este é o palpite da IA."
          : cards.some((card) => !card.wasMarked)
            ? "Um cartão ficou desmarcado no chat."
            : null;
  return { id, hoje: sentOn, frase: phrase, itens, use: "pendente", hint };
}
