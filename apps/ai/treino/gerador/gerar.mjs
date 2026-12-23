// Gera as frases de treino. Puro: mesma semente, mesmos dados.
// Cada frase sai como { hoje, frase, itens }: o dia que "hoje" era, o que a pessoa disse, e os itens no
// formato que o modelo deve responder.
import { similarity } from "../prova/pontuar.mjs";
import { addDays } from "./calendario.mjs";
import { clauseWithoutSubject, clauseWithoutValue, expenseClause } from "./gastos.mjs";
import { notCreatingClause } from "./nao-cria.mjs";
import { roughened } from "./ruido.mjs";
import {
  bareTask,
  eventTask,
  intentTask,
  pastTask,
  payTask,
  receivedTask,
  sharedDeadlineTasks,
  storyThenTask,
  valueTask,
} from "./tarefas.mjs";

/** Acima disto, uma frase gerada é considerada cópia de uma frase medida. */
export const LEAK_THRESHOLD = 0.8;

/** O "hoje" de cada frase é um dia qualquer deste intervalo (inclui um ano bissexto). */
const FIRST_TODAY = "2026-01-01";
const TODAYS = 1096;

export function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const between = (lowest, highest) => lowest + Math.floor(next() * (highest - lowest + 1));
  return {
    next,
    between,
    chance: (probability) => next() < probability,
    pick: (list) => list[between(0, list.length - 1)],
    /** Escolhe um valor de `[[peso, valor], ...]`, na proporção dos pesos. */
    share: (table) => {
      const total = table.reduce((sum, [weight]) => sum + weight, 0);
      let draw = next() * total;
      for (const [weight, value] of table) {
        draw -= weight;
        if (draw <= 0) return value;
      }
      return table[0][1];
    },
  };
}

const OPENINGS = ["ah, ", "então, ", "olha, ", "anota aí: ", "só pra registrar, ", "bom, ", "ó, "];
const MOMENTS = ["hoje ", "ontem ", "agora há pouco ", "hoje cedo ", "no almoço ", "sábado "];
const PAYMENT_ENDINGS = [
  " no pix",
  " no cartão",
  " em dinheiro",
  " no débito",
  " no crédito",
  " só hoje",
];
const CONNECTORS = [" e ", " e ", ", ", ", e ", " e depois ", " e também ", ". ", " e ainda "];
const JOINING_CONNECTORS = [" e ", " e ", ", "];

const withoutAccents = (text) => text.normalize("NFD").replace(/\p{M}/gu, "");
const capitalized = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function decorated(random, clause) {
  if (clause.item === null) return { text: roughened(random, clause.text), item: null };
  const isExpense = clause.item.action === "createExpense";
  const moment = isExpense && random.chance(0.18) ? random.pick(MOMENTS) : "";
  const ending = isExpense && random.chance(0.12) ? random.pick(PAYMENT_ENDINGS) : "";
  const text = roughened(random, `${moment}${clause.text}${ending}`);
  return { text, item: { ...clause.item, sourceText: text } };
}

/** Junta os pedaços e aplica o jeito de escrever à frase e aos trechos de origem. */
function assemble(random, clauses, connectors = CONNECTORS) {
  const pieces = clauses.map((clause) => decorated(random, clause));
  const opening = random.chance(0.12) ? random.pick(OPENINGS) : "";
  let sentence = pieces.reduce(
    (text, piece, position) =>
      position === 0 ? piece.text : `${text}${random.pick(connectors)}${piece.text}`,
    "",
  );
  sentence = `${opening}${sentence}`;
  const isTyped = random.chance(0.4);
  const dropsAccents = random.chance(0.12);
  const asWritten = (text) => (dropsAccents ? withoutAccents(text) : text);
  const items = pieces.flatMap(({ item }, position) => {
    if (item === null) return [];
    const startsSentence = isTyped && position === 0 && !opening;
    const sourceText = startsSentence ? capitalized(item.sourceText) : item.sourceText;
    return [{ ...item, sourceText: asWritten(sourceText) }];
  });
  const endsAlready = /[.?!]$/.test(sentence);
  const ending = random.chance(0.08) ? "!" : ".";
  const frase = isTyped ? `${capitalized(sentence)}${endsAlready ? "" : ending}` : sentence;
  return { frase: asWritten(frase), itens: items };
}

const several = (random, count, makeClause) =>
  Array.from({ length: count }, () => makeClause(random));

const inRandomOrder = (random, clauses) => (random.chance(0.5) ? clauses : clauses.reverse());

/**
 * Quanto de cada tipo de frase entra nos dados. As fatias somam 1. O terceiro item, quando existe, são
 * os únicos conectores que servem: um prazo dito no começo vale para todos os pedaços ligados por "e".
 */
const KINDS = [
  [0.17, (random) => [expenseClause(random)]],
  [0.07, (random) => several(random, 2, expenseClause)],
  [0.03, (random) => several(random, random.between(3, 4), expenseClause)],
  [0.04, (random) => [clauseWithoutValue(random)]],
  [0.02, (random) => [clauseWithoutSubject(random)]],
  [0.02, (random) => [expenseClause(random), clauseWithoutValue(random)]],
  [0.08, (random, today) => [intentTask(random, today)]],
  [0.04, (random, today) => [bareTask(random, today)]],
  [0.06, (random, today) => [eventTask(random, today)]],
  [0.06, (random, today) => [payTask(random, today)]],
  [0.05, (random, today) => [valueTask(random, today)]],
  [
    0.03,
    (random, today) =>
      Array.from({ length: random.between(2, 3) }, () =>
        random.pick([intentTask, intentTask, bareTask, payTask, eventTask])(random, today),
      ),
  ],
  [0.02, (random, today) => sharedDeadlineTasks(random, today), JOINING_CONNECTORS],
  [0.03, (random, today) => storyThenTask(random, today), [", ", ", ", ". ", " e "]],
  [0.05, (random) => [pastTask(random)]],
  [0.03, (random) => [receivedTask(random)]],
  [0.09, (random) => [notCreatingClause(random)]],
  [
    0.05,
    (random, today) =>
      inRandomOrder(random, [
        expenseClause(random),
        random.pick([eventTask(random, today), pastTask(random), intentTask(random, today)]),
      ]),
  ],
  [0.04, (random) => inRandomOrder(random, [expenseClause(random), notCreatingClause(random)])],
  [
    0.02,
    (random, today) =>
      inRandomOrder(random, [intentTask(random, today), notCreatingClause(random)]),
  ],
];

function randomExample(random) {
  const hoje = addDays(FIRST_TODAY, random.between(0, TODAYS - 1));
  let draw = random.next();
  const [, makeClauses, connectors] =
    KINDS.find(([share]) => {
      draw -= share;
      return draw <= 0;
    }) ?? KINDS[0];
  return { hoje, ...assemble(random, makeClauses(random, hoje), connectors) };
}

/** `count` frases diferentes entre si e que não copiam nenhuma das medidas. */
export function generateDataset({ seed, count, measuredPhrases }) {
  const random = createRandom(seed);
  const phrases = new Map();
  const copiesMeasuredPhrase = (frase) =>
    measuredPhrases.some((measured) => similarity(measured, frase) > LEAK_THRESHOLD);
  for (let attempt = 0; phrases.size < count && attempt < count * 4; attempt += 1) {
    const example = randomExample(random);
    if (phrases.has(example.frase) || copiesMeasuredPhrase(example.frase)) continue;
    phrases.set(example.frase, example);
  }
  return [...phrases.values()];
}
