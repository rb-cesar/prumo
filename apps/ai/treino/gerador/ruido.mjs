// O jeito de escrever de quem digita rápido ou dita: gíria, abreviação e erro de digitação.
// Vale para o pedaço inteiro, então a frase e o trecho de origem continuam iguais.
import { NUMBER_WORDS } from "./valores.mjs";

const SLANG = [
  [/\bpara o\b/g, "pro"],
  [/\bpara a\b/g, "pra"],
  [/\bpara\b/g, "pra"],
  [/\bhoje\b/g, "hj"],
  [/\bvocê\b/g, "vc"],
  [/\btambém\b/g, "tb"],
  [/\bporque\b/g, "pq"],
  [/\bnão\b/g, "n"],
];

/** Palavras que o erro de digitação não mexe: o que dá o dia, a hora e o valor continua legível. */
const LEFT_ALONE =
  /^(segunda|terça|quarta|quinta|sexta|sábado|domingo|amanhã|amanha|hoje|depois|daqui|semana|manhã|tarde|noite|horas|reais|centavos|meia|meio)/;

function withTypo(random, text) {
  const words = [...text.matchAll(/\p{L}+/gu)].filter(
    ([word]) => word.length >= 5 && !LEFT_ALONE.test(word) && !NUMBER_WORDS.has(word),
  );
  if (words.length === 0) return text;
  const { 0: word, index } = random.pick(words);
  const position = random.between(1, word.length - 3);
  const typo = random.pick([
    word.slice(0, position) + word[position + 1] + word[position] + word.slice(position + 2),
    word.slice(0, position) + word.slice(position + 1),
    word.slice(0, position) + word[position] + word.slice(position),
  ]);
  return text.slice(0, index) + typo + text.slice(index + word.length);
}

export function roughened(random, text) {
  let result = text;
  if (random.chance(0.3)) {
    for (const [pattern, replacement] of SLANG) {
      if (random.chance(0.7)) result = result.replace(pattern, replacement);
    }
  }
  return random.chance(0.07) ? withTypo(random, result) : result;
}
