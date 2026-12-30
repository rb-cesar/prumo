import { describe, expect, it } from "vitest";
import { gmailTrigger } from "./gmail.trigger.ts";

const signal = {
  kind: "external" as const,
  service: "gmail",
  type: "email-received",
  channel: "inbox",
  key: "m1",
  at: new Date("2026-12-22T10:00:00Z"),
  now: new Date("2026-12-22T10:05:00Z"),
  taskId: null,
  data: { de: "Banco Ação <aviso@banco.com>", assunto: "Fatura de dezembro" },
};
const since = new Date("2026-12-22T00:00:00Z");

describe("Trigger do Gmail", () => {
  it("começa com o remetente e o assunto ditos, sem olhar acentos", () => {
    const settings = { from: "banco acao", subject: "FATURA" };

    expect(gmailTrigger.start(signal, settings, since)).toMatchObject({ key: "m1" });
  });

  it("não começa com outro remetente, nem com o que chegou antes de ligar", () => {
    expect(gmailTrigger.start(signal, { from: "loja", subject: null }, since)).toBeNull();
    expect(gmailTrigger.start(signal, { from: "banco", subject: null }, signal.now)).toBeNull();
  });

  it("sem filtro nenhum fica incompleto e não escuta", () => {
    const settings = { from: null, subject: null };

    expect(gmailTrigger.isIncomplete?.(settings)).toBe(true);
    expect(gmailTrigger.listensTo?.(settings)).toBeNull();
  });
});
