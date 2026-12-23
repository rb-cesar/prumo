// Uma frase de treino como conversa: o mesmo texto que o modelo lê no uso.
import { userMessage } from "./calendario.mjs";

/** Uma linha do arquivo de treino. */
export const asConversation = (instructions, { hoje, frase, itens }) =>
  JSON.stringify({
    mensagens: [
      { role: "system", content: instructions },
      { role: "user", content: userMessage(hoje, frase) },
      { role: "assistant", content: JSON.stringify({ items: itens }) },
    ],
  });
