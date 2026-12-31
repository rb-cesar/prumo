/* As marcas que a IA escreve antes de um trecho, como `[[happy]]`. */

import { isReaction, type ReactionName } from "./reactions.ts";

const CUE = /\[\[([a-z]{1,20})\]\] */g;
/** Uma marca que ainda está chegando, partida entre dois pedaços. */
const UNFINISHED_CUE = /\[(\[[a-z]{0,20}\]?)?$/;

export function reactionsIn(text: string): ReactionName[] {
  return [...text.matchAll(CUE)].flatMap(([, name = ""]) => (isReaction(name) ? [name] : []));
}

export const withoutCues = (text: string): string => text.replace(CUE, "");

/** Enquanto a resposta chega, o começo de uma marca ainda não vai para a tela. */
export const beforeCue = (text: string): string => text.replace(UNFINISHED_CUE, "");
