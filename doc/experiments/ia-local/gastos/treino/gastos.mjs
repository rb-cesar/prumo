// Frases de gasto já feito. Cada gerador devolve { text, item } e recebe só o sorteio.
import { expenseItem } from "./itens.mjs";
import { randomAmount } from "./valores.mjs";
import { COUNTABLE, SPENDING } from "./vocabulario.mjs";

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
  (place, value) => `me custou ${value} ${place}`,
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
  (thing, value) => `${thing} me custou ${value}`,
  (thing, value) => `${value} ${thing.replace(/^(o|a|os|as) /, "n$1 ")}`,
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

export function expenseClause(random) {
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

export function clauseWithoutValue(random) {
  const spending = random.pick(SPENDING);
  const usesPlace = spending.place && (!spending.thing || random.chance(0.5));
  const subject = usesPlace ? spending.place : spending.thing;
  const text = random.pick(CLAUSES_WITHOUT_VALUE[usesPlace ? "place" : "thing"])(subject);
  return { text, item: expenseItem(text, spending.description, null, spending.envelopeName) };
}

export function clauseWithoutSubject(random) {
  const amount = randomAmount(random);
  const text = random.pick(CLAUSES_WITHOUT_SUBJECT)(amount.said);
  return { text, item: expenseItem(text, "", amount.reais, null) };
}
