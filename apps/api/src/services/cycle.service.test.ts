import { describe, expect, it } from "vitest";
import { CycleService } from "./cycle.service.ts";

describe("CycleService", () => {
  it.each([
    ["2026-11-13", "2026-11-08", "2026-11-14"],
    ["2026-11-14", "2026-11-08", "2026-11-14"],
    ["2026-11-15", "2026-11-15", "2026-11-21"],
    ["2026-12-01", "2026-11-29", "2026-12-05"],
  ])("o ciclo de %s vai de domingo, %s, a sábado, %s", (day, start, end) => {
    expect(new CycleService().containing(day)).toEqual({ start, end });
  });
});
