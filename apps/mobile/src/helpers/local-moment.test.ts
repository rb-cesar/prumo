import { describe, expect, it } from "vitest";
import { localDayOf, localTimeOf } from "./local-moment";

describe("local-moment", () => {
  it("lê o instante no dia e na hora do aparelho", () => {
    const lateNight = new Date(2026, 11, 2, 23, 5).toISOString();

    expect(localDayOf(lateNight)).toBe("2026-12-02");
    expect(localTimeOf(lateNight)).toBe("23:05");
  });
});
