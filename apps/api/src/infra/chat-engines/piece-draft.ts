import type { PlanDraft } from "../../schemas/plan-draft.schema.ts";
import {
  blank,
  LOOSE_WORDS,
  OTHER_INTENT,
  plain,
  SPENDING_VERB,
  TASK_INTENT,
} from "./rules-text.ts";
import { type FoundAmount, SpokenAmounts } from "./spoken-amounts.ts";

type DraftItem = PlanDraft["items"][number];

/** Os únicos dias que o motor de regras sabe contar: dias a partir de hoje. */
const DAYS_BY_WORD: ReadonlyArray<[RegExp, number]> = [
  [/\bdepois de amanha\b/, 2],
  [/\bamanha\b/, 1],
  [/\bhoje\b/, 0],
];

const ENVELOPE_WORDS: Record<string, RegExp> = {
  Moradia: /\b(aluguel|condominio|(conta de )?(luz|agua|energia))\b/,
  Mercado: /\b(mercado|supermercado|padaria|feira|pao|hortifruti|acougue)\b/,
  Transporte:
    /\b(uber|no 99|gasolina|combustivel|abasteci|onibus|metro|estacionamento|oficina|pedagio|taxi)\b/,
  Lazer: /\b(cinema|show|jogo|bar|parque|ingresso|boliche)\b/,
  Saúde: /\b(remedio|farmacia|medico|dentista|consulta|exame)\b/,
  Assinaturas: /\b(streaming|assinei|assinatura|netflix|spotify)\b/,
  Restaurantes:
    /\b(almoco|almocei|jantar|jantei|delivery|cafe|pizza|lanche|lanchei|restaurante|ifood|sorvete)\b/,
};

/** Quando a frase só tem o verbo ("almocei por 32"), ele diz o que foi. */
const DESCRIPTION_BY_VERB: Record<string, string> = {
  almocei: "Almoço",
  jantei: "Jantar",
  lanchei: "Lanche",
  abasteci: "Combustível",
};

const WHEN_WORDS =
  /\b(hoje|ontem|anteontem|agora|(na |no |nesse |neste )?(segunda|terca|quarta|quinta|sexta|sabado|domingo)(-feira)?|dia \d{1,2})\b/g;

/** O que sobra do pedaço sem verbo, valor, dia e palavras soltas nas pontas. */
function describePiece(piece: string, plainPiece: string, amount: FoundAmount | null): string {
  let remaining = plainPiece;
  if (amount !== null) {
    remaining =
      remaining.slice(0, amount.start) +
      " ".repeat(amount.end - amount.start) +
      remaining.slice(amount.end);
  }
  remaining = blank(blank(remaining, WHEN_WORDS), new RegExp(SPENDING_VERB, "g"));

  const words = [...remaining.matchAll(/[^\s.!?,;]+/g)].map((match) => ({
    plainWord: match[0],
    originalWord: piece.slice(match.index, match.index + match[0].length),
  }));
  const isLoose = (word: { plainWord: string } | undefined) =>
    word !== undefined && LOOSE_WORDS.has(word.plainWord);
  while (isLoose(words[0])) words.shift();
  while (isLoose(words.at(-1))) words.pop();

  const description = words.map((word) => word.originalWord).join(" ");
  if (description !== "") return description.charAt(0).toUpperCase() + description.slice(1);
  const verb = plainPiece.match(SPENDING_VERB)?.[0] ?? "";
  return DESCRIPTION_BY_VERB[verb] ?? "";
}

/** "às 20h30", "as 9" ou "as 20:30", como HH:MM. `null` se a frase não tem hora. */
function findTime(plainPiece: string): string | null {
  const found = plainPiece.match(/\bas (\d{1,2})(?:[h:](\d{2})?)?(?!\d)/);
  if (found === null) return null;
  const [, hour = "", minutes = "00"] = found;
  return `${hour.padStart(2, "0")}:${minutes}`;
}

/** Um pedaço da frase e o item de rascunho que ele pode virar. */
export class PieceDraft {
  private readonly piece: string;
  private readonly plainPiece: string;
  readonly amounts: SpokenAmounts;

  constructor(piece: string) {
    this.piece = piece;
    this.plainPiece = plain(piece);
    this.amounts = new SpokenAmounts(this.plainPiece);
  }

  get hasSpendingVerb(): boolean {
    return SPENDING_VERB.test(this.plainPiece);
  }

  get hasOtherIntent(): boolean {
    return OTHER_INTENT.test(this.plainPiece);
  }

  get asksForTask(): boolean {
    return TASK_INTENT.test(this.plainPiece);
  }

  /** O envelope dito pelo nome ou sugerido pelas palavras. */
  envelopeAmong(envelopeNames: string[]): string | null {
    const saidByName = envelopeNames.find((name) => this.plainPiece.includes(plain(name)));
    if (saidByName !== undefined) return saidByName;
    return envelopeNames.find((name) => ENVELOPE_WORDS[name]?.test(this.plainPiece)) ?? null;
  }

  toTask(): DraftItem {
    const days = DAYS_BY_WORD.find(([pattern]) => pattern.test(this.plainPiece))?.[1] ?? null;
    const amount = this.amounts.chosen;
    const direction = /\breceb\w+/.test(this.plainPiece) ? "income" : "expense";
    return {
      action: "createTask",
      sourceText: this.piece,
      title: this.piece.trim(),
      days,
      time: findTime(this.plainPiece),
      done: false,
      amountInCents: amount?.amountInCents ?? null,
      direction: amount === null ? null : direction,
    };
  }

  toExpense(envelopeName: string | null): DraftItem {
    const amount = this.amounts.chosen;
    return {
      action: "createExpense",
      sourceText: this.piece,
      description: describePiece(this.piece, this.plainPiece, amount),
      amountInCents: amount?.amountInCents ?? null,
      envelopeName,
    };
  }

  toUnsupported(): DraftItem {
    return { action: "unsupported", sourceText: this.piece };
  }
}
