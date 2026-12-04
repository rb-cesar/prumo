// Compara os cartões que apareceriam com os que deveriam aparecer. Regra pura: sem arquivo nem rede.

/**
 * "certa": os cartões saem como deveriam.
 * "incompleta": falta preencher algum campo, e o cartão pediria à pessoa.
 * "errada": veio coisa preenchida errada, ou cartão a mais ou a menos.
 */
export function judge(expectedExpenses, draftedExpenses) {
  if (draftedExpenses.length > expectedExpenses.length) {
    return { verdict: "errada", problems: ["cartão a mais"] };
  }
  if (draftedExpenses.length < expectedExpenses.length) {
    return { verdict: "errada", problems: ["cartão faltando"] };
  }

  const wrong = [];
  const blank = [];
  expectedExpenses.forEach((expected, position) => {
    const drafted = draftedExpenses[position];
    const expectedCents = expected.valor === null ? null : Math.round(expected.valor * 100);

    if (drafted.amountInCents !== expectedCents) {
      if (drafted.amountInCents === null) blank.push("valor em branco");
      else wrong.push(expectedCents === null ? "valor inventado" : "valor errado");
    }
    if (!expected.envelope.includes(drafted.envelopeName)) {
      if (drafted.envelopeName === null) blank.push("envelope em branco");
      else wrong.push("envelope errado");
    }
  });

  const problems = [...new Set([...wrong, ...blank])];
  if (wrong.length > 0) return { verdict: "errada", problems };
  return { verdict: blank.length > 0 ? "incompleta" : "certa", problems };
}

const normalized = (phrase) =>
  phrase
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\d+/g, "0") // o número em si não torna duas frases parecidas
    .replace(/\s+/g, " ")
    .trim();

function trigramCounts(phrase) {
  const padded = ` ${normalized(phrase)} `;
  const counts = new Map();
  for (let start = 0; start + 3 <= padded.length; start += 1) {
    const trigram = padded.slice(start, start + 3);
    counts.set(trigram, (counts.get(trigram) ?? 0) + 1);
  }
  return counts;
}

/** De 0 a 1: quanto duas frases se parecem na escrita (trechos de três letras em comum). */
export function similarity(first, second) {
  const firstCounts = trigramCounts(first);
  const secondCounts = trigramCounts(second);
  const squaredSize = (counts) => [...counts.values()].reduce((sum, n) => sum + n * n, 0);
  let shared = 0;
  for (const [trigram, n] of firstCounts) shared += n * (secondCounts.get(trigram) ?? 0);
  const size = Math.sqrt(squaredSize(firstCounts) * squaredSize(secondCounts));
  return size === 0 ? 0 : shared / size;
}

/** Os mais parecidos com a frase, com o mais parecido por último (fica mais perto do pedido). */
export function mostSimilar(phrase, examples, howMany) {
  return examples
    .map((example) => ({ example, score: similarity(phrase, example.frase) }))
    .sort((first, second) => second.score - first.score)
    .slice(0, howMany)
    .reverse()
    .map((ranked) => ranked.example);
}
