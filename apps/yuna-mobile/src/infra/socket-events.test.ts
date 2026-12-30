import { beforeAll, describe, expect, it, vi } from "vitest";

/* Como no celular: `Event` existe, os eventos da ligação não. */
beforeAll(async () => {
  vi.stubGlobal("MessageEvent", undefined);
  vi.stubGlobal("CloseEvent", undefined);
  await import("./socket-events");
});

describe("eventos da ligação", () => {
  it("copia uma mensagem recebida, como o cliente da conversa faz", () => {
    const received = Object.assign(new Event("message"), { data: '{"type":"state"}' });

    const copy = new MessageEvent(received.type, received);

    expect(copy.type).toBe("message");
    expect(copy.data).toBe('{"type":"state"}');
  });

  it("guarda o motivo de uma ligação fechada", () => {
    const closed = new CloseEvent("close", { code: 1006, reason: "sem rede" });

    expect([closed.code, closed.reason, closed.wasClean]).toEqual([1006, "sem rede", false]);
  });
});
