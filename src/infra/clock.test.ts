import { describe, expect, it } from "vitest";
import { formatLocalDate } from "@/helpers/local-moment";
import { FixedClock } from "@/tests/fixed-clock";

describe("formatLocalDate", () => {
  it("formata como AAAA-MM-DD com zeros à esquerda", () => {
    const thirdOfNovember = new Date(2026, 10, 3);

    expect(formatLocalDate(thirdOfNovember)).toBe("2026-11-03");
  });
});

describe("FixedClock", () => {
  it("devolve sempre o dia combinado", () => {
    const clock = new FixedClock("2026-11-13");

    expect(clock.today()).toBe("2026-11-13");
  });

  it("usa o mesmo dia no agora e no hoje", () => {
    const clock = new FixedClock("2026-11-13");

    expect(formatLocalDate(clock.now())).toBe(clock.today());
  });
});
