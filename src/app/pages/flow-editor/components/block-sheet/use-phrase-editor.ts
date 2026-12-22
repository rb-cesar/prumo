import { useState } from "react";
import type { PhrasePart, PhraseWord } from "@/app/shared/flow-block-phrase";

const isWord = (part: PhrasePart): part is PhraseWord => part.kind === "word";

/** Qual palavra da frase está aberta para mudar. Começa na que falta escolher, se houver. */
export function usePhraseEditor(phrase: readonly PhrasePart[]) {
  const words = phrase.filter(isWord);
  const [openKey, setOpenKey] = useState(() => words.find((word) => word.isMissing)?.key ?? null);
  return {
    view: { openWord: words.find((word) => word.key === openKey) ?? null },
    actions: {
      toggleWord: (key: string) => setOpenKey((current) => (current === key ? null : key)),
    },
  };
}
