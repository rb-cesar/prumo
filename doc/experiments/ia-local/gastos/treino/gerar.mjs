// Gera as frases de treino. Puro: mesma semente, mesmos dados.
// Cada frase sai como { frase, itens }, com os itens no formato que o modelo deve responder.
import { similarity } from "../pontuar.mjs";
import { randomAmount } from "./valores.mjs";
import { BILLS, COUNTABLE, OTHER_PHRASES, PEOPLE, SPENDING, WISHES } from "./vocabulario.mjs";

/** Acima disto, uma frase gerada é considerada cópia de uma frase medida. */
export const LEAK_THRESHOLD = 0.95;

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
  };
}

const expenseItem = (sourceText, description, amount, envelopeName) => ({
  sourceText,
  action: "createExpense",
  description,
  amount,
  envelopeName,
});

const unsupportedItem = (sourceText) => ({
  sourceText,
  action: "unsupported",
  description: "",
  amount: null,
  envelopeName: null,
});

const PLACE_CLAUSES = [
  (place, value) => `gastei ${value} ${place}`,
  (place, value) => `gastei ${value} ${place}`,
  (place, value) => `paguei ${value} ${place}`,
  (place, value) => `deixei ${value} ${place}`,
  (place, value) => `foram ${value} ${place}`,
  (place, value) => `saiu ${value} ${place}`,
  (place, value) => `${value} ${place}`,
  (place, value) => `${place} foi ${value}`,
  (place, value) => `${place} deu ${value}`,
  (place, value) => `${place} gastei ${value}`,
  (place, value) => `passei ${place} e gastei ${value}`,
  (place, value) => `torrei ${value} ${place}`,
];

const THING_CLAUSES = [
  (thing, value) => `paguei ${thing}, ${value}`,
  (thing, value) => `paguei ${value} n${thing}`,
  (thing, value) => `paguei ${thing} por ${value}`,
  (thing, value) => `gastei ${value} com ${thing}`,
  (thing, value) => `gastei ${value} com ${thing}`,
  (thing, value) => `comprei ${thing} por ${value}`,
  (thing, value) => `${thing} foi ${value}`,
  (thing, value) => `${thing} deu ${value}`,
  (thing, value) => `${thing} custou ${value}`,
  (thing, value) => `${thing} saiu por ${value}`,
  (thing, value) => `${thing}, ${value}`,
  (thing, value) => `acertei ${thing}: ${value}`,
];

const CLAUSES_WITHOUT_VALUE = {
  place: [
    (place) => `gastei ${place}`,
    (place) => `gastei um dinheiro ${place}`,
    (place) => `paguei uma coisa ${place}`,
    (place) => `fiz um gasto ${place}`,
  ],
  thing: [
    (thing) => `paguei ${thing}`,
    (thing) => `comprei ${thing}`,
    (thing) => `acertei ${thing}`,
    (thing) => `já paguei ${thing}`,
  ],
};

const CLAUSES_WITHOUT_SUBJECT = [
  (value) => `gastei ${value}`,
  (value) => `gastei ${value} hoje`,
  (value) => `paguei ${value}`,
  (value) => `saíram ${value} da conta`,
  (value) => `foram embora ${value}`,
  (value) => `fiz um pix de ${value}`,
  (value) => `passei ${value} no cartão`,
];

const COUNTABLE_CLAUSES = [
  (count, things, value) => `comprei ${count} ${things} por ${value}`,
  (count, things, value) => `peguei ${count} ${things}, deu ${value}`,
  (count, things, value) => `${count} ${things} por ${value}`,
  (count, things, value) => `gastei ${value} em ${count} ${things}`,
];

/** "n" + "o aluguel" vira "no aluguel"; antes de "um" e "uma" vira "num" e "numa". */
const usesArticle = (thing) => /^(o|a|os|as|um|uma) /.test(thing);

function expenseClause(random) {
  if (random.chance(0.07)) {
    const [things, description, envelopeName] = random.pick(COUNTABLE);
    const amount = randomAmount(random);
    const count = random.pick(["2", "3", "4", "5", "6", "duas", "três"]);
    const text = random.pick(COUNTABLE_CLAUSES)(count, things, amount.said);
    return { text, item: expenseItem(text, description, amount.reais, envelopeName) };
  }
  const spending = random.pick(SPENDING);
  const amount = randomAmount(random);
  const usesPlace = spending.place && (!spending.thing || random.chance(0.55));
  const subject = usesPlace ? spending.place : spending.thing;
  let clauses = usesPlace ? PLACE_CLAUSES : THING_CLAUSES;
  if (!usesPlace && !usesArticle(subject)) clauses = THING_CLAUSES.slice(2);
  const text = random.pick(clauses)(subject, amount.said);
  return {
    text,
    item: expenseItem(text, spending.description, amount.reais, spending.envelopeName),
  };
}

function clauseWithoutValue(random) {
  const spending = random.pick(SPENDING);
  const usesPlace = spending.place && (!spending.thing || random.chance(0.5));
  const subject = usesPlace ? spending.place : spending.thing;
  const text = random.pick(CLAUSES_WITHOUT_VALUE[usesPlace ? "place" : "thing"])(subject);
  return { text, item: expenseItem(text, spending.description, null, spending.envelopeName) };
}

function clauseWithoutSubject(random) {
  const amount = randomAmount(random);
  const text = random.pick(CLAUSES_WITHOUT_SUBJECT)(amount.said);
  return { text, item: expenseItem(text, "", amount.reais, null) };
}

const NOT_AN_EXPENSE = [
  // Ainda vai pagar ou fazer.
  [
    (r) => `preciso pagar ${r.pick(BILLS)}`,
    (r, v) => `tenho que pagar ${r.pick(BILLS)} de ${v} sexta`,
    (r, v) => `amanhã vou pagar ${v} de ${r.pick(BILLS).replace(/^(o|a) /, "")}`,
    (r) => `falta pagar ${r.pick(BILLS)}`,
    (r) => `me lembra de pagar ${r.pick(BILLS)} dia ${r.between(1, 28)}`,
    (r) => `${r.pick(BILLS)} vence dia ${r.between(1, 28)}`,
    (r, v) => `${r.pick(BILLS)} de ${v} vence semana que vem`,
    (r) => `semana que vem tenho que comprar ${r.pick(WISHES)}`,
    (_, v) => `vou gastar uns ${v} no mercado no sábado`,
  ],
  // Dinheiro que entrou.
  [
    (_, v) => `recebi ${v} de salário`,
    (r, v) => `recebi ${v} d${r.pick(PEOPLE)}`,
    (_, v) => `caiu ${v} na minha conta`,
    (r, v) => `${r.pick(PEOPLE)} me pagou ${v}`,
    (r, v) => `${r.pick(PEOPLE)} me devolveu ${v}`,
    (_, v) => `entrou ${v} do freela`,
    (_, v) => `vendi uma coisa por ${v}`,
    (_, v) => `ganhei ${v} de bônus`,
    (_, v) => `me reembolsaram ${v}`,
  ],
  // Guardar dinheiro e metas.
  [
    (_, v) => `guardei ${v} na reserva`,
    (r, v) => `separa ${v} para ${r.pick(WISHES)}`,
    (r, v) => `quero juntar ${v} para ${r.pick(WISHES)}`,
    (r, v) => `cria uma meta de ${v} para ${r.pick(WISHES)}`,
    (_, v) => `coloquei ${v} na poupança`,
    (_, v) => `investi ${v} esse mês`,
    (_, v) => `quero economizar ${v} por mês`,
  ],
  // Perguntas.
  [
    (r) => `quanto eu gastei ${r.pick(SPENDING.filter((s) => s.place)).place} esse mês?`,
    (r) => `quanto ainda tenho no envelope de ${r.pick(["Mercado", "Lazer", "Saúde"])}?`,
    (r, v) => `dá para gastar ${v} com ${r.pick(WISHES)}?`,
    (r) => `quando vence ${r.pick(BILLS)}?`,
    (_, v) => `será que cabe uma compra de ${v} esse mês?`,
    () => `qual foi meu maior gasto da semana?`,
  ],
  // Apagar ou mudar.
  [
    () => `apaga o último gasto`,
    (_, v) => `exclui a compra de ${v}`,
    (r) => `remove o gasto com ${r.pick(SPENDING.filter((s) => s.thing)).thing}`,
    (_, v) => `muda o valor do último lançamento para ${v}`,
    (r) => `o gasto ${r.pick(SPENDING.filter((s) => s.place)).place} está errado, apaga`,
  ],
  // Não aconteceu.
  [
    (r, v) => `quase comprei ${r.pick(WISHES)} de ${v}`,
    (r, v) => `não comprei ${r.pick(WISHES)}, estava ${v}`,
    (r, v) => `desisti de gastar ${v} com ${r.pick(WISHES)}`,
    (r, v) => `vi ${r.pick(WISHES)} por ${v} mas não levei`,
    (_, v) => `pensei em gastar ${v} e deixei pra lá`,
  ],
];

function notAnExpenseClause(random) {
  const text = random.chance(0.07)
    ? random.pick(OTHER_PHRASES)
    : random.pick(random.pick(NOT_AN_EXPENSE))(random, randomAmount(random).said);
  return { text, item: unsupportedItem(text) };
}

const OPENINGS = ["ah, ", "então, ", "olha, ", "anota aí: ", "só pra registrar, ", "bom, ", "ó, "];
const MOMENTS = ["hoje ", "ontem ", "agora há pouco ", "hoje cedo ", "no almoço ", "sábado "];
const PAYMENT_ENDINGS = [" no pix", " no cartão", " em dinheiro", " no débito", " no crédito"];
const CONNECTORS = [" e ", " e ", ", ", ", e ", " e depois ", " e também ", ". ", " e ainda "];

const withoutAccents = (text) => text.normalize("NFD").replace(/\p{M}/gu, "");
const capitalized = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function decorated(random, clause) {
  const isExpense = clause.item.action === "createExpense";
  const moment = isExpense && random.chance(0.18) ? random.pick(MOMENTS) : "";
  const ending = isExpense && random.chance(0.12) ? random.pick(PAYMENT_ENDINGS) : "";
  const text = `${moment}${clause.text}${ending}`;
  return { text, item: { ...clause.item, sourceText: text } };
}

/** Junta os pedaços e aplica o jeito de escrever à frase e aos trechos de origem. */
function assemble(random, clauses) {
  const pieces = clauses.map((clause) => decorated(random, clause));
  const opening = random.chance(0.12) ? random.pick(OPENINGS) : "";
  let sentence = pieces.reduce(
    (text, piece, position) =>
      position === 0 ? piece.text : `${text}${random.pick(CONNECTORS)}${piece.text}`,
    "",
  );
  sentence = `${opening}${sentence}`;
  const isTyped = random.chance(0.4);
  const dropsAccents = random.chance(0.12);
  const asWritten = (text) => (dropsAccents ? withoutAccents(text) : text);
  const items = pieces.map(({ item }, position) => {
    const startsSentence = isTyped && position === 0 && !opening;
    const sourceText = startsSentence ? capitalized(item.sourceText) : item.sourceText;
    return { ...item, sourceText: asWritten(sourceText) };
  });
  const endsAlready = /[.?!]$/.test(sentence);
  const frase = isTyped ? `${capitalized(sentence)}${endsAlready ? "" : "."}` : sentence;
  return { frase: asWritten(frase), itens: items };
}

const several = (random, count, makeClause) =>
  Array.from({ length: count }, () => makeClause(random));

/** Quanto de cada tipo de frase entra nos dados. As fatias somam 1. */
const KINDS = [
  [0.34, (random) => [expenseClause(random)]],
  [0.16, (random) => several(random, 2, expenseClause)],
  [0.06, (random) => several(random, random.between(3, 4), expenseClause)],
  [0.07, (random) => [clauseWithoutValue(random)]],
  [0.04, (random) => [clauseWithoutSubject(random)]],
  [0.03, (random) => [expenseClause(random), clauseWithoutValue(random)]],
  [0.22, (random) => [notAnExpenseClause(random)]],
  [
    0.08,
    (random) => {
      const pair = [expenseClause(random), notAnExpenseClause(random)];
      return random.chance(0.5) ? pair : pair.reverse();
    },
  ],
];

function randomPhrase(random) {
  let draw = random.next();
  const [, makeClauses] =
    KINDS.find(([share]) => {
      draw -= share;
      return draw <= 0;
    }) ?? KINDS[0];
  return assemble(random, makeClauses(random));
}

/** `count` frases diferentes entre si e que não copiam nenhuma das medidas. */
export function generateDataset({ seed, count, measuredPhrases }) {
  const random = createRandom(seed);
  const phrases = new Map();
  const copiesMeasuredPhrase = (frase) =>
    measuredPhrases.some((measured) => similarity(measured, frase) > LEAK_THRESHOLD);
  for (let attempt = 0; phrases.size < count && attempt < count * 4; attempt += 1) {
    const example = randomPhrase(random);
    if (phrases.has(example.frase) || copiesMeasuredPhrase(example.frase)) continue;
    phrases.set(example.frase, example);
  }
  return [...phrases.values()];
}
