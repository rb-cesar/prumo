/* A ligação com a conversa: o mesmo servidor e a mesma chave, no cabeçalho. */

import { API_URL, bearerOf } from "./api-client";

const url = new URL(API_URL);

/** O React Native aceita cabeçalhos no WebSocket; o navegador, não. */
const NativeSocket = WebSocket as unknown as new (
  url: string,
  protocols?: string | string[],
  options?: { headers: Record<string, string> },
) => WebSocket;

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
      agent: "yuna",
      /** Uma conversa só: o app é de uma pessoa. */
      name: "eu",
      host: url.host,
      protocol: url.protocol === "https:" ? ("wss" as const) : ("ws" as const),
      WebSocket: AuthorizedSocket as unknown as typeof WebSocket,
    },
  };
}
