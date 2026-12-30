/*
 * O celular tem `Event`, mas não `MessageEvent` nem `CloseEvent` como globais, e a ligação da conversa
 * cria os dois ao receber e ao cair. Sem eles o app quebra na primeira mensagem do servidor.
 */

class SocketMessageEvent extends Event {
  readonly data: unknown;

  constructor(type: string, init?: { data?: unknown }) {
    super(type);
    this.data = init?.data;
  }
}

class SocketCloseEvent extends Event {
  readonly code: number;
  readonly reason: string;
  readonly wasClean: boolean;

  constructor(type: string, init?: { code?: number; reason?: string; wasClean?: boolean }) {
    super(type);
    this.code = init?.code ?? 0;
    this.reason = init?.reason ?? "";
    this.wasClean = init?.wasClean ?? false;
  }
}

const target = globalThis as unknown as { MessageEvent?: unknown; CloseEvent?: unknown };
target.MessageEvent ??= SocketMessageEvent;
target.CloseEvent ??= SocketCloseEvent;

export {};
