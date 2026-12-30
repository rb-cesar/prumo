import { describe, expect, it } from "vitest";
import { dayOf, isDayOver, previewOf } from "./day-rule.ts";

const SAO_PAULO = "America/Sao_Paulo";
const at = (local: string) => Date.parse(`${local}-03:00`);

describe("isDayOver", () => {
  it("usa o dia do fuso da pessoa, e não o do servidor", () => {
    expect(dayOf(at("2026-12-30T23:30:00"), SAO_PAULO)).toBe("2026-12-30");
  });

  it("não corta a conversa que atravessa a meia-noite", () => {
    const stamps = { startedAt: at("2026-12-30T23:00:00"), lastAt: at("2026-12-31T00:50:00") };

    expect(isDayOver(stamps, at("2026-12-31T01:00:00"), SAO_PAULO)).toBe(false);
  });

  it("começa outra depois de um tempo parado, quando o dia mudou", () => {
    const stamps = { startedAt: at("2026-12-30T23:00:00"), lastAt: at("2026-12-31T01:00:00") };

    expect(isDayOver(stamps, at("2026-12-31T09:00:00"), SAO_PAULO)).toBe(true);
  });

  it("não começa outra no mesmo dia, por mais que demore", () => {
    const stamps = { startedAt: at("2026-12-30T08:00:00"), lastAt: at("2026-12-30T08:01:00") };

    expect(isDayOver(stamps, at("2026-12-30T22:00:00"), SAO_PAULO)).toBe(false);
  });
});

describe("previewOf", () => {
  it("é o primeiro pedido da pessoa", () => {
    const messages = [
      { id: "1", role: "user" as const, parts: [{ type: "text" as const, text: "comprar\n pão" }] },
      { id: "2", role: "assistant" as const, parts: [{ type: "text" as const, text: "Feito." }] },
    ];

    expect(previewOf(messages)).toBe("comprar pão");
  });
});
