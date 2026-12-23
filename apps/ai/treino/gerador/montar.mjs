// Junta os pedaços de uma frase e aplica o jeito de escrever.
import { roughened } from "./ruido.mjs";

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
const CONNECTORS = [
  " e ",
  " e ",
  ", ",
  ", e ",
  " e depois ",
  " e também ",
  ". ",
  " e ainda ",
];
export const JOINING_CONNECTORS = [" e ", " e ", ", "];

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
export function assemble(random, clauses, connectors = CONNECTORS) {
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
