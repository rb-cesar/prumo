import { readFileSync } from "node:fs";
import { describeFullDate } from "@prumo/shared/helpers/day-labels";

let cachedInstructions: string | undefined;

/** Lido só quando a IA está ligada: no Cloudflare não há arquivo para ler. */
function instructions(): string {
  cachedInstructions ??= readFileSync(
    new URL("./trained-model-instructions.txt", import.meta.url),
    "utf8",
  ).trim();
  return cachedInstructions;
}

/** Marcas que separam as partes da conversa: o que a pessoa escreve não pode conter nenhuma. */
const CONVERSATION_MARK = /<\|[^|]*\|>/g;

/** O mesmo texto do treino: mudar uma letra pede treinar de novo. */
export class ModelPrompt {
  private readonly phrase: string;
  private readonly today: string;

  constructor(phrase: string, today: string) {
    this.phrase = phrase;
    this.today = today;
  }

  toText(): string {
    const safePhrase = this.phrase.replace(CONVERSATION_MARK, " ");
    return (
      `<|im_start|>system\n${instructions()}<|im_end|>\n` +
      `<|im_start|>user\nHoje é ${describeFullDate(this.today)}.\n${safePhrase}<|im_end|>\n` +
      "<|im_start|>assistant\n<think>\n\n</think>\n\n"
    );
  }
}
