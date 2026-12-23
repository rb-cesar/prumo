import { describe, expect, it } from "vitest";
import { dayOf, momentAt, timeOf, weekdayOf } from "./moments.ts";

const ZONE = "America/Sao_Paulo";

describe("contas no fuso da pessoa", () => {
  // 01:30 em UTC ainda é a véspera, 22:30, em São Paulo.
  const now = new Date("2026-12-22T01:30:00Z");

  it("diz o dia, a hora e o dia da semana de lá", () => {
    expect([dayOf(now, ZONE), timeOf(now, ZONE), weekdayOf(now, ZONE)]).toEqual([
      "2026-12-21",
      "22:30",
      1,
    ]);
  });

  it("monta um horário de lá como instante", () => {
    expect(momentAt(now, 1, 8, 0, ZONE).toISOString()).toBe("2026-12-22T11:00:00.000Z");
  });
});
