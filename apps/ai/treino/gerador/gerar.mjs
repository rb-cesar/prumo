// Gera as frases de treino. Puro: mesma semente, mesmos dados.
// Cada frase sai como { hoje, frase, itens }: o dia que "hoje" era, o que a pessoa disse, e os itens no
// formato que o modelo deve responder.
import { similarity } from "../prova/semelhanca.mjs";
import { randomExample } from "./mistura.mjs";
import { createRandom } from "./sorteio.mjs";

/** Acima disto, uma frase gerada é considerada cópia de uma frase medida. */
export const LEAK_THRESHOLD = 0.8;

/** `count` frases diferentes entre si e que não copiam nenhuma das medidas. */
export function generateDataset({
  seed,
  count,
  measuredPhrases,
  random = createRandom(seed),
  makeExample = randomExample,
}) {
  const phrases = new Map();
  const copiesMeasuredPhrase = (frase) =>
    measuredPhrases.some((measured) => similarity(measured, frase) > LEAK_THRESHOLD);
  for (let attempt = 0; phrases.size < count && attempt < count * 4; attempt += 1) {
    const example = makeExample(random);
    if (phrases.has(example.frase) || copiesMeasuredPhrase(example.frase)) continue;
    phrases.set(example.frase, example);
  }
  return [...phrases.values()];
}
