/**
 * Motor provisório do chat: regras de texto, sem IA, só para gastos em frases simples. Existe para o
 * chat funcionar de ponta a ponta antes do modelo treinado, que entra no lugar dele pelo mesmo contrato.
 * Na dúvida, não adivinha: deixa o campo vazio ou responde que não sabe.
 */

import type { PlanDraft, PlanDrafter } from "./plan-drafter";

type DraftItem = PlanDraft["items"][number];

/** Mesmo tamanho do texto original, então uma posição vale nos dois. */
function plain(text: string): string {
  return Array.from(text, (character) => (character.normalize("NFD")[0] ?? "").toLowerCase()).join(
    "",
  );
}

const SPENDING_VERB =
  /\b(acabei de (?:pagar|comprar|gastar|almocar|jantar|abastecer)|paguei|gastei|comprei|almocei|jantei|lanchei|abasteci|assinei|torrei|peguei|custou|deu)\b/;

/** Entrada, tarefa, meta, correção ou pergunta: nada disso o motor provisório faz. */
const OTHER_INTENT =
  /\b(recebi|receber|caiu|entrou|vendi|me pagou|me deve|preciso|tenho que|tenho de|lembr\w+|vence|vou|guard\w+|meta|juntar|apag\w+|exclu\w+|quanto|na verdade|corrig\w+|tira|muda|troca)\b/;

/** Só o que é claramente "a fazer": o motor de regras não adivinha tarefas. */
const TASK_INTENT = /\b(preciso|tenho que|tenho de)\b/;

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

const AMOUNT =
  /(?:r\$ ?)?(?<![\p{L}\d.,])\d+(?:\.\d{3})*(?:,\d{1,2})?(?![\p{L}\d])(?: ?(?:reais|real|conto|contos|pila))?/gu;

/** Trechos com número que não é dinheiro. */
const NOT_MONEY =
  /\bdia \d{1,2}\b|\d{1,2}\/\d{1,2}(\/\d{2,4})?|\b(as \d{1,2}(:\d{2})?|(no|na) 99)\b/g;

const WHEN_WORDS =
  /\b(hoje|ontem|anteontem|agora|(na |no |nesse |neste )?(segunda|terca|quarta|quinta|sexta|sabado|domingo)(-feira)?|dia \d{1,2})\b/g;

const LOOSE_WORDS = new Set(
  "no na nos nas num numa em com de do da dos das um uma o a os as pelo pela por e ja la".split(
    " ",
  ),
);

type FoundAmount = { start: number; end: number; amountInCents: number; isMarkedAsMoney: boolean };

/** Troca o trecho por espaços, sem mudar o tamanho do texto. */
function blank(text: string, pattern: RegExp): string {
  return text.replace(pattern, (found) => " ".repeat(found.length));
}

function findAmounts(plainPiece: string): FoundAmount[] {
  const searchable = blank(plainPiece, NOT_MONEY);
  return [...searchable.matchAll(AMOUNT)].map((match) => {
    const [written] = match;
    const digits = written
      .replace(/[^\d.,]/g, "")
      .replace(/\./g, "")
      .replace(",", ".");
    const saysCurrency = /r\$|reais|real|conto|pila/.test(written);
    const comesAfterPor = /\bpor $/.test(searchable.slice(0, match.index));
    return {
      start: match.index,
      end: match.index + written.length,
      amountInCents: Math.round(Number(digits) * 100),
      isMarkedAsMoney: saysCurrency || comesAfterPor,
    };
  });
}

/** O valor do gasto. Com mais de um candidato e nenhum claro ("2 de 30"), não escolhe. */
function chooseAmount(amounts: FoundAmount[]): FoundAmount | null {
  const marked = amounts.filter((amount) => amount.isMarkedAsMoney);
  const candidates = marked.length > 0 ? marked : amounts;
  const [only] = candidates;
  return candidates.length === 1 && only !== undefined && only.amountInCents > 0 ? only : null;
}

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

function draftTask(piece: string, plainPiece: string, amounts: FoundAmount[]): DraftItem {
  const days = DAYS_BY_WORD.find(([pattern]) => pattern.test(plainPiece))?.[1] ?? null;
  const amount = chooseAmount(amounts);
  const direction = /\breceb\w+/.test(plainPiece) ? "income" : "expense";
  return {
    action: "createTask",
    sourceText: piece,
    title: piece.trim(),
    days,
    time: findTime(plainPiece),
    done: false,
    amountInCents: amount?.amountInCents ?? null,
    direction: amount === null ? null : direction,
  };
}

function suggestEnvelope(plainPiece: string, envelopeNames: string[]): string | null {
  const saidByName = envelopeNames.find((name) => plainPiece.includes(plain(name)));
  if (saidByName !== undefined) return saidByName;
  return envelopeNames.find((name) => ENVELOPE_WORDS[name]?.test(plainPiece)) ?? null;
}

/**
 * Corta a frase em um pedaço por gasto. Um corte só vale se o pedaço se sustenta: tem verbo de gasto,
 * ou tem valor e mais alguma palavra. Senão ele fica junto do anterior ("pão e leite por 12").
 */
function splitIntoPieces(phrase: string): string[] {
  const plainPhrase = plain(phrase);
  const separators = [...plainPhrase.matchAll(/\s*(?:;|\n|\.(?!\d)|,(?!\d)|\se\s)\s*/g)];

  const ranges: Array<{ start: number; end: number; followsAnd: boolean }> = [];
  let start = 0;
  let followsAnd = false;
  for (const separator of separators) {
    ranges.push({ start, end: separator.index, followsAnd });
    start = separator.index + separator[0].length;
    followsAnd = separator[0].trim() === "e";
  }
  ranges.push({ start, end: phrase.length, followsAnd });

  /** "comprei pão e leite por 12": o "e" liga duas coisas da mesma compra. */
  const completesThePurchase = (
    previous: { start: number; end: number },
    range: { start: number; end: number; followsAnd: boolean },
  ) => {
    const before = plainPhrase.slice(previous.start, previous.end);
    const piece = plainPhrase.slice(range.start, range.end);
    return (
      range.followsAnd &&
      findAmounts(before).length === 0 &&
      !SPENDING_VERB.test(piece) &&
      !TASK_INTENT.test(piece) &&
      findAmounts(piece)[0]?.start !== 0
    );
  };

  const standsAlone = ({ start, end }: { start: number; end: number }) => {
    const piece = plainPhrase.slice(start, end);
    if (SPENDING_VERB.test(piece)) return true;
    const hasAmount = findAmounts(piece).length > 0;
    const otherWords = blank(piece, AMOUNT)
      .split(/\s+/)
      .filter((word) => word !== "" && !LOOSE_WORDS.has(word));
    return (hasAmount && otherWords.length > 0) || OTHER_INTENT.test(piece);
  };

  const joined: Array<{ start: number; end: number; isComplete: boolean }> = [];
  for (const range of ranges.filter(({ start, end }) => end > start)) {
    const previous = joined.at(-1);
    const isComplete = standsAlone(range);
    if (previous === undefined) joined.push({ ...range, isComplete });
    else if (!isComplete || !previous.isComplete || completesThePurchase(previous, range)) {
      previous.end = range.end;
      previous.isComplete = previous.isComplete || isComplete;
    } else joined.push({ ...range, isComplete });
  }
  return joined.map(({ start, end }) => phrase.slice(start, end).trim()).filter(Boolean);
}

export function createRulesPlanDrafter(): PlanDrafter {
  return {
    engine: "rules",
    async draftPlan({ phrase, envelopeNames }): Promise<PlanDraft> {
      // "paguei 45 no mercado, 40 no cinema": o verbo vale para os pedaços seguintes.
      let isListingExpenses = false;

      const items = splitIntoPieces(phrase.normalize("NFC")).map((piece): DraftItem => {
        const plainPiece = plain(piece);
        const hasOwnVerb = SPENDING_VERB.test(plainPiece);
        const isOtherIntent = OTHER_INTENT.test(plainPiece);
        const amounts = findAmounts(plainPiece);
        const envelopeName = suggestEnvelope(plainPiece, envelopeNames);

        if (TASK_INTENT.test(plainPiece) && !hasOwnVerb) {
          isListingExpenses = false;
          return draftTask(piece, plainPiece, amounts);
        }

        const continuesTheList = isListingExpenses && amounts.length > 0;
        const namesSomethingKnown = envelopeName !== null && amounts.length > 0;
        const isExpense = !isOtherIntent && (hasOwnVerb || continuesTheList || namesSomethingKnown);
        isListingExpenses = isExpense;
        if (!isExpense) return { action: "unsupported", sourceText: piece };

        const amount = chooseAmount(amounts);
        return {
          action: "createExpense",
          sourceText: piece,
          description: describePiece(piece, plainPiece, amount),
          amountInCents: amount?.amountInCents ?? null,
          envelopeName,
        };
      });

      return { items };
    },
  };
}
