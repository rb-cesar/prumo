import { describeFullDate } from "@prumo/shared/helpers/day-labels";
import instructionsFile from "./trained-model-instructions.txt?raw";

const instructions = instructionsFile.trim();

/** Marcas que separam as partes da conversa: o que a pessoa escreve não pode conter nenhuma. */
const CONVERSATION_MARK = /<\|[^|]*\|>/g;

/**
 * O mesmo texto do treino. Mudar uma letra aqui pede um modelo treinado de novo. A primeira linha
 * da pessoa diz que dia é hoje, para a IA contar "sexta" e "dia 20" em dias a partir de hoje.
 */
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
      `<|im_start|>system\n${instructions}<|im_end|>\n` +
      `<|im_start|>user\nHoje é ${describeFullDate(this.today)}.\n${safePhrase}<|im_end|>\n` +
      "<|im_start|>assistant\n<think>\n\n</think>\n\n"
    );
  }
}
