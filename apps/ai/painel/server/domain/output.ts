// Lê, na saída dos scripts, o quanto a etapa andou e a nota da prova.
import type { Progress, Score } from "../../shared/run.ts";

/** `treinar.py` escreve "passo 25/2000 ..."; `responder.py`, só "25/151" numa linha. */
const PROGRESS = /^(?:passo (\d+)\/(\d+) .*|(\d+)\/(\d+))\r?$/gm;

export function readProgress(text: string): Progress | null {
  const last = [...text.matchAll(PROGRESS)].at(-1);
  if (!last) return null;
  return { done: Number(last[1] ?? last[3]), total: Number(last[2] ?? last[4]) };
}

/** `treinar.py` escreve "validacao no passo 1000: erro 0.0046" ao fim de cada época. */
export const readValidation = (text: string) =>
  [...text.matchAll(/^validacao no passo (\d+): erro ([\d.]+)/gm)].map(([, step, loss]) => ({
    step: Number(step),
    loss: Number(loss),
  }));

/** O resumo que `avaliar-chat.mjs` grava: `{ frases, vereditos: { certa } }`. */
export function readScore(json: string | null): Score | null {
  if (json === null) return null;
  try {
    const { frases, vereditos } = JSON.parse(json);
    const right = vereditos?.certa;
    return typeof right === "number" && typeof frases === "number"
      ? { right, total: frases }
      : null;
  } catch {
    return null;
  }
}
