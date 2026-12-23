// Quanto duas frases se parecem na escrita. Regra pura: sem arquivo nem rede.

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
