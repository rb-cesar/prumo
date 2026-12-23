/* A factory da Tradução: acha o tradutor pelo tipo. Cada tradutor é um arquivo na pasta do plugin. */

import type { ExternalSignal } from "../events/signal.ts";

export type ExternalTranslator<Type extends string, Raw> = {
  type: Type;
  translate(raw: Raw, now: Date): ExternalSignal | null;
};

export function createExternalEventFactory<Type extends string, Raw>(
  translators: ReadonlyArray<ExternalTranslator<Type, Raw>>,
) {
  return {
    /** `null` quando o que veio não serve para este tipo. */
    create(type: Type, raw: Raw, now: Date): ExternalSignal | null {
      const translator = translators.find((candidate) => candidate.type === type);
      return translator?.translate(raw, now) ?? null;
    },
  };
}
