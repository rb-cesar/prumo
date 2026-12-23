/* Os pedaços de uma frase: texto parado e palavras que a pessoa toca para mudar. */

import type { FlowNode } from "trama-engine/editor";

export type Option<Choice> = { label: string; isSelected: boolean; choice: Choice };

/** O valor que se escreve, quando as opções não bastam. */
export type Field<Choice> = {
  kind: "text" | "time" | "money";
  label: string;
  value: string;
  /** `null` se o que foi escrito não serve. */
  choiceOf: (value: string) => Choice | null;
};

export type Part<Choice> =
  | { kind: "text"; text: string; isMissing: boolean }
  | {
      kind: "word";
      key: string;
      text: string;
      /** Falta escolher ou escrever. */
      isMissing: boolean;
      options: Array<Option<Choice>>;
      field: Field<Choice> | null;
    };

export type PhrasePart = Part<FlowNode>;
export type PhraseWord = Extract<PhrasePart, { kind: "word" }>;

export const text = (value: string, isMissing = false) =>
  ({ kind: "text", text: value, isMissing }) as const;

type WordInput<Choice> = {
  key: string;
  options: Array<Option<Choice>>;
  field?: Field<Choice> | null;
  /** O texto da palavra; sem ele, é o da opção escolhida. */
  text?: string | undefined;
};

/** Sem opção escolhida nem texto, a palavra pede uma escolha. */
export function word<Choice>({
  key,
  options,
  field = null,
  ...input
}: WordInput<Choice>): Part<Choice> {
  const chosenText = input.text ?? options.find((option) => option.isSelected)?.label;
  const isMissing = chosenText === undefined || chosenText === "";
  const shown = isMissing ? "escolha" : chosenText;
  return { kind: "word", key, text: shown, isMissing, options, field };
}

/** Uma palavra só em destaque: quem a muda é a folha, num campo próprio. */
export const chosen = <Choice>(key: string, value: string | undefined): Part<Choice> =>
  word({ key, options: [], text: value ?? "" });
