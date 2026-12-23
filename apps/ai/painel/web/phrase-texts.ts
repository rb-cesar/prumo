import type { Item, PhraseUse } from "../shared/phrases.ts";

export const USE_LABELS: Record<PhraseUse, string> = {
  pendente: "A conferir",
  treino: "Treino",
  prova: "Prova",
  fora: "Não usar",
};

export const ACTION_LABELS: Record<Item["action"], string> = {
  createExpense: "Gasto já feito",
  createTask: "Tarefa",
  unsupported: "Não cria nada",
};

export const ENVELOPES = [
  "Moradia",
  "Mercado",
  "Transporte",
  "Lazer",
  "Saúde",
  "Assinaturas",
  "Restaurantes",
];

export const blankItem = (sourceText: string): Item => ({
  sourceText,
  action: "createTask",
  description: "",
  amount: null,
  envelopeName: null,
  days: null,
  time: null,
  direction: null,
  done: false,
});

/** Trocar a ação limpa o que só vale para a outra. */
export function withAction(item: Item, action: Item["action"]): Item {
  const blank = { ...blankItem(item.sourceText), action, done: null };
  if (action === "unsupported") return blank;
  const kept = { ...blank, description: item.description, amount: item.amount };
  return action === "createTask"
    ? { ...kept, direction: item.amount === null ? null : "expense", done: false }
    : kept;
}
