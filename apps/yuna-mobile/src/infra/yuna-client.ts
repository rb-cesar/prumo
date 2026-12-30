/* A ligação com a conversa: o mesmo servidor e a mesma chave, no cabeçalho. */

import type {
  ChatDayResponse,
  ChatDaysResponse,
  TurnChatDayResponse,
} from "@prumo/shared/schemas/chat-day.schema";
import { type NoticeItem, YUNA_CONVERSATION } from "@prumo/shared/schemas/chat-notice.schema";
import { API_URL, bearerOf, fetchFromApi } from "./api-client";

const url = new URL(API_URL);

/** O React Native aceita cabeçalhos no WebSocket; o navegador, não. */
const NativeSocket = WebSocket as unknown as new (
  url: string,
  protocols?: string | string[],
  options?: { headers: Record<string, string> },
) => WebSocket;

const AGENT = "yuna";

/** Os pedidos comuns à conversa, fora do canal ao vivo. A chave vai como nos outros pedidos. */
async function ofConversation<Answer>(path: string, init?: RequestInit): Promise<Answer> {
  const response = await fetchFromApi(
    `${API_URL}/agents/${AGENT}/${YUNA_CONVERSATION}/${path}`,
    init,
  );
  return (await response.json()) as Answer;
}

export const yunaDays = {
  list: () => ofConversation<ChatDaysResponse>("days"),
  read: (day: string) => ofConversation<ChatDayResponse>(`days/${day}`),
  /** Guarda o dia que acabou, se for a hora. */
  turn: () => ofConversation<TurnChatDayResponse>("today", { method: "POST" }),
};

export const yunaNotices = {
  /** Um aviso que o app calcula. A conversa descarta o que já foi avisado. */
  post: async (items: NoticeItem[]) => {
    await fetchFromApi(`${API_URL}/agents/${AGENT}/${YUNA_CONVERSATION}/notices`, {
      method: "POST",
      body: JSON.stringify({ items }),
    });
  },
};

export function yunaConnectionOf(accessKey: string) {
  const headers = { Authorization: bearerOf(accessKey) };
  class AuthorizedSocket extends NativeSocket {
    constructor(address: string, protocols?: string | string[]) {
      super(address, protocols, { headers });
    }
  }
  return {
    headers,
    agent: {
      agent: AGENT,
      name: YUNA_CONVERSATION,
      host: url.host,
      protocol: url.protocol === "https:" ? ("wss" as const) : ("ws" as const),
      WebSocket: AuthorizedSocket as unknown as typeof WebSocket,
    },
  };
}
