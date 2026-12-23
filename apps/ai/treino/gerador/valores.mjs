// Jeitos de dizer um valor em reais. Puro: o sorteio entra por parâmetro.

const UNITS = [
  "zero",
  "um",
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
  "dez",
  "onze",
  "doze",
  "treze",
  "catorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
];
const TENS = [
  "",
  "",
  "vinte",
  "trinta",
  "quarenta",
  "cinquenta",
  "sessenta",
  "setenta",
  "oitenta",
  "noventa",
];
const HUNDREDS = [
  "",
  "cento",
  "duzentos",
  "trezentos",
  "quatrocentos",
  "quinhentos",
  "seiscentos",
  "setecentos",
  "oitocentos",
  "novecentos",
];

/** Número inteiro de 1 a 9999 por extenso. */
export function numberInWords(number) {
  if (number < 20) return UNITS[number];
  if (number < 100) {
    const unit = number % 10;
    return TENS[Math.floor(number / 10)] + (unit ? ` e ${UNITS[unit]}` : "");
  }
  if (number === 100) return "cem";
  if (number < 1000) {
    const rest = number % 100;
    return HUNDREDS[Math.floor(number / 100)] + (rest ? ` e ${numberInWords(rest)}` : "");
  }
  const thousands = Math.floor(number / 1000);
  const rest = number % 1000;
  const head = thousands === 1 ? "mil" : `${UNITS[thousands]} mil`;
  if (!rest) return head;
  const joinsWithAnd = rest < 100 || rest % 100 === 0;
  return `${head}${joinsWithAnd ? " e " : " "}${numberInWords(rest)}`;
}

/** Todas as palavras que aparecem num número por extenso, para o ruído não estragar um valor. */
export const NUMBER_WORDS = new Set(
  Array.from({ length: 999 }, (_, index) => numberInWords(index + 1))
    .join(" ")
    .split(" "),
);

const twoDigits = (cents) => String(cents).padStart(2, "0");

function wholeAmount(random) {
  const size = random.next();
  if (size < 0.4) return random.between(2, 49);
  if (size < 0.75) return random.between(50, 299);
  if (size < 0.92) return random.between(3, 19) * 50;
  return random.between(10, 90) * 100;
}

const WHOLE_FORMS = [
  (reais) => `${reais}`,
  (reais) => `${reais}`,
  (reais) => `${reais} reais`,
  (reais) => `${reais} reais`,
  (reais) => `R$ ${reais}`,
  (reais) => `R$${reais}`,
  (reais) => `${reais} conto`,
  (reais) => `${reais} pila`,
  (reais) => `${numberInWords(reais)} reais`,
  (reais) => numberInWords(reais),
];

const CENTS_FORMS = [
  (reais, cents) => `${reais},${twoDigits(cents)}`,
  (reais, cents) => `${reais},${twoDigits(cents)}`,
  (reais, cents) => `R$ ${reais},${twoDigits(cents)}`,
  (reais, cents) => `${reais},${twoDigits(cents)} reais`,
  (reais, cents) => `${reais} e ${cents}`,
  (reais, cents) => `${reais} reais e ${cents}`,
  (reais, cents) => `${reais} reais e ${cents} centavos`,
  (reais, cents) => `${numberInWords(reais)} e ${numberInWords(cents)}`,
  (reais, cents) => `${numberInWords(reais)} reais e ${numberInWords(cents)} centavos`,
];

const toBrazilianThousands = (reais) => reais.toLocaleString("pt-BR");

/** Um valor e como a pessoa o diz: { reais, said }. */
export function randomAmount(random) {
  const kind = random.next();
  if (kind < 0.03) {
    const cents = random.pick([25, 50, 75, 90]);
    return { reais: cents / 100, said: `${cents} centavos` };
  }
  if (kind < 0.07) {
    const reais = random.between(2, 80);
    return { reais: reais + 0.5, said: random.pick([`${reais} e meio`, `${reais} reais e meio`]) };
  }
  if (kind < 0.3) {
    const reais = random.between(11, 400);
    const cents = random.chance(0.4) ? random.pick([50, 90, 99, 20, 75]) : random.between(10, 99);
    return { reais: (reais * 100 + cents) / 100, said: random.pick(CENTS_FORMS)(reais, cents) };
  }
  const reais = wholeAmount(random);
  if (reais >= 1000 && random.chance(0.5)) {
    const written = toBrazilianThousands(reais);
    return { reais, said: random.pick([written, `R$ ${written}`, `${written} reais`]) };
  }
  return { reais, said: random.pick(WHOLE_FORMS)(reais) };
}
