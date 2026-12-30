/*
 * O modelo às vezes deixa na resposta as marcas internas do "pensar", mesmo com ele desligado (acontece
 * depois de uma tool): `<|channel>thought … <channel|>`. Nada disso é para a pessoa.
 */

const OPEN = "<|channel>";
const CLOSE = "<channel|>";
/** Uma marca inteira: `<|algo>`, `<algo|>` ou `<|"|>`. */
const MARK = /<\|[^<>|\n]{0,20}\|?>|<[a-z_]{1,20}\|>/g;
/** O começo de uma marca que ainda está chegando. */
const UNFINISHED_MARK = /<\|?[a-z_"]{0,20}\|?$/;
/** O nome do canal, colado na marca de abertura. */
const CHANNEL_NAME = /<\|channel>(thought|analysis)?/g;

const unmarked = (text: string) => text.replace(MARK, "");

/** O rótulo solto, sem a marca de abertura, que ainda espera o fecho. */
function isLooseLabel(text: string): boolean {
  const start = text.trimStart();
  return start !== "" && ("thought".startsWith(start) || start.startsWith("thought\n"));
}

/** A resposta pronta, só com o que é para ler. */
export function withoutReasoning(text: string): string {
  const end = text.lastIndexOf(CLOSE);
  if (end >= 0) return unmarked(text.slice(end + CLOSE.length)).trim();
  // Sem o fecho não dá para saber onde o raciocínio acaba: saem só as marcas e o nome do canal.
  const left = unmarked(text.replace(CHANNEL_NAME, "")).trim();
  return left === "thought" ? "" : left;
}

/** O que já dá para mostrar de uma resposta que ainda está chegando. */
export function visibleSoFar(received: string): string {
  const end = received.lastIndexOf(CLOSE);
  if (end >= 0) return visible(received.slice(end + CLOSE.length));
  const open = received.indexOf(OPEN);
  const before = open >= 0 ? received.slice(0, open) : received;
  return isLooseLabel(before) ? "" : visible(before);
}

const visible = (text: string) => unmarked(text.replace(UNFINISHED_MARK, "")).trimStart();
