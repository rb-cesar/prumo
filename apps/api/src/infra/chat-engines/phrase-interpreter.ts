import type { ChatMode, ChatUnderstanding } from "@prumo/shared/schemas/chat.schema";

export type PhraseToInterpret = {
  phrase: string;
  /** A tela escolhida. Fora de "criar", é ela que diz o que fazer. */
  mode: ChatMode;
  today: string;
  envelopeNames: string[];
};

/** Entende a frase e mais nada. `null` quando a resposta não serve. */
export type PhraseInterpreter = {
  interpret(request: PhraseToInterpret): Promise<ChatUnderstanding | null>;
};
