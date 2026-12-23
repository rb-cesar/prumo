// Busca na API do Prumo as frases mandadas no chat.
import {
  type TrainingPhrase,
  trainingPhraseListSchema,
} from "@prumo/shared/schemas/training.schema";

export type ChatSource = () => Promise<TrainingPhrase[]>;

export class ChatSourceError extends Error {}

export function apiChatSource(url: string, key: string | null): ChatSource {
  return async () => {
    if (!key) throw new ChatSourceError("Falta a chave: ponha PRUMO_API_CHAVE em apps/ai/.env.");
    const response = await fetch(new URL("chat/training-phrases", `${url.replace(/\/$/, "")}/`), {
      headers: { Authorization: `Bearer ${key}` },
    }).catch(() => {
      throw new ChatSourceError(`A API do Prumo não respondeu em ${url}.`);
    });
    if (!response.ok) {
      const reason = response.status === 404 ? "essa API ainda não tem as frases" : response.status;
      throw new ChatSourceError(`A API do Prumo recusou o pedido (${reason}).`);
    }
    return trainingPhraseListSchema.parse(await response.json()).phrases;
  };
}
