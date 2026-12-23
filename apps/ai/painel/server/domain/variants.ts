// Variantes de uma frase conferida. Por código, a resposta muda junto com o que é trocado; a reescrita pela
// IA só vale se passar pela conferência.
import { similarity } from "../../../../../doc/experiments/ia-local/gastos/pontuar.mjs";
import { addDays } from "../../../../../doc/experiments/ia-local/gastos/treino/calendario.mjs";
import {
  createRandom,
  LEAK_THRESHOLD,
} from "../../../../../doc/experiments/ia-local/gastos/treino/gerar.mjs";
import { roughened } from "../../../../../doc/experiments/ia-local/gastos/treino/ruido.mjs";
import {
  NUMBER_WORDS,
  randomAmount,
} from "../../../../../doc/experiments/ia-local/gastos/treino/valores.mjs";
import type { Item, Phrase } from "../../shared/phrases.ts";

export type Draft = { hoje: string; frase: string; itens: Item[] };
type Random = ReturnType<typeof createRandom>;

const NAMES = [
  "Ana",
  "Bruno",
  "Carla",
  "Diego",
  "Elisa",
  "Fábio",
  "Gabi",
  "João",
  "Lúcia",
  "Marcos",
];
const OPENINGS = ["", "", "anota aí: ", "então, ", "olha, ", "ó, "];
/** Quando a frase cita um dia do calendário, a data de "hoje" não pode mudar. */
const CALENDAR =
  /segunda|terça|quarta|quinta|sexta|sábado|domingo|\bdia \d|\d\/\d|janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|semana|mês/i;
const DAY_WORDS = /(?<!\p{L})(depois de amanhã|amanhã|hoje|ontem)(?!\p{L})/giu;

/** Frase parecida demais com uma da prova entregaria a resposta. */
export const leaks = (frase: string, examPhrases: string[]) =>
  examPhrases.some((exam) => similarity(exam, frase) > LEAK_THRESHOLD);

/** Troca um trecho na frase, nos trechos de origem e nas descrições. */
function replaced(draft: Draft, from: RegExp, to: string): Draft {
  const swap = (value: string) => value.replace(from, to);
  return {
    ...draft,
    frase: swap(draft.frase),
    itens: draft.itens.map((item) => ({
      ...item,
      sourceText: swap(item.sourceText),
      description: swap(item.description),
    })),
  };
}

const changed = (draft: Draft, position: number, change: Partial<Item>): Draft => ({
  ...draft,
  itens: draft.itens.map((item, index) => (index === position ? { ...item, ...change } : item)),
});

/** Só troca o valor que aparece em algarismos, uma única vez. */
function withNewAmounts(random: Random, draft: Draft): Draft {
  return draft.itens.reduce((current, item, position) => {
    if (item.amount === null) return current;
    const [whole = "", cents] = item.amount.toFixed(2).split(".");
    const tail = cents === "00" ? "(,00)?" : `,${cents}`;
    const written = new RegExp(`(?<![\\d,.:])${whole}${tail}(?![\\dh:]|[,.]\\d)`, "g");
    if ((current.frase.match(written) ?? []).length !== 1) return current;
    const { reais } = randomAmount(random);
    const said = reais.toLocaleString("pt-BR", {
      minimumFractionDigits: Number.isInteger(reais) ? 0 : 2,
      useGrouping: false,
    });
    return changed(replaced(current, written, said), position, { amount: reais });
  }, draft);
}

function withNewTimes(random: Random, draft: Draft): Draft {
  return draft.itens.reduce((current, item, position) => {
    const [hour, minute] = item.time?.split(":") ?? [];
    if (!hour || minute !== "00") return current;
    const written = new RegExp(`(?<![\\d:,])${Number(hour)}(h|:00| horas)(?!\\d)`, "g");
    const [found] = current.frase.match(written) ?? [];
    if (!found) return current;
    const next = random.between(13, 22);
    const suffix = found.slice(String(Number(hour)).length);
    const time = `${next}:00`;
    return changed(replaced(current, written, `${next}${suffix}`), position, { time });
  }, draft);
}

function withNewDay(random: Random, draft: Draft): Draft {
  const [item] = draft.itens;
  const words = draft.frase.match(DAY_WORDS) ?? [];
  if (draft.itens.length !== 1 || item?.action !== "createTask" || words.length !== 1) return draft;
  if (item.days === null) return draft;
  const [word, days] = random.pick<[string, number]>(
    item.done
      ? [
          ["hoje", 0],
          ["ontem", -1],
        ]
      : [
          ["hoje", 0],
          ["amanhã", 1],
          ["depois de amanhã", 2],
        ],
  );
  return changed(replaced(draft, new RegExp(DAY_WORDS), word), 0, { days });
}

function withNewNames(random: Random, draft: Draft): Draft {
  return NAMES.reduce((current, name) => {
    const written = new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, "gu");
    return written.test(current.frase) ? replaced(current, written, random.pick(NAMES)) : current;
  }, draft);
}

/** Jeito de escrever: um começo de fala e, em frase de um item só, gíria e erro de digitação. */
function withStyle(random: Random, draft: Draft): Draft {
  const [item] = draft.itens;
  const single = draft.itens.length === 1 && item;
  const body = single ? roughened(random, draft.frase) : draft.frase;
  return {
    ...draft,
    frase: `${random.pick(OPENINGS)}${body}`,
    itens: single ? [{ ...item, sourceText: body }] : draft.itens,
  };
}

export function codeVariants(
  phrase: Phrase,
  examPhrases: string[],
  count: number,
  seed = 1,
): Draft[] {
  const random = createRandom(seed);
  const found = new Map<string, Draft>();
  for (let attempt = 0; found.size < count && attempt < count * 4; attempt += 1) {
    let draft: Draft = { hoje: phrase.hoje, frase: phrase.frase, itens: phrase.itens };
    if (!CALENDAR.test(draft.frase)) {
      draft = { ...draft, hoje: addDays("2026-01-01", random.between(0, 1095)) };
    }
    for (const change of [withNewAmounts, withNewTimes, withNewDay, withNewNames, withStyle]) {
      draft = change(random, draft);
    }
    if (draft.frase === phrase.frase || leaks(draft.frase, examPhrases)) continue;
    found.set(draft.frase, draft);
  }
  return [...found.values()];
}

/** O que não pode mudar numa reescrita: números, dias, dias da semana e nomes. */
function anchors(frase: string): string {
  const words = frase.match(/\p{L}+/gu) ?? [];
  const kept = [
    ...(frase.match(/\d+([.,:]\d+)?/g) ?? []),
    ...words.filter((word) => NUMBER_WORDS.has(word.toLowerCase()) && word !== "e"),
    ...(frase.toLowerCase().match(DAY_WORDS) ?? []),
    ...(frase.toLowerCase().match(/segunda|terça|quarta|quinta|sexta|sábado|domingo/g) ?? []),
    ...words.filter((word) => NAMES.includes(word)),
  ];
  return kept
    .map((part) => part.toLowerCase())
    .sort()
    .join("|");
}

export const keepsAnchors = (original: string, rewrite: string) =>
  anchors(original) === anchors(rewrite);
