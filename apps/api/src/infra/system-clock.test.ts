import { afterEach, describe, expect, it, vi } from "vitest";
import { SystemClock } from "./system-clock.ts";

afterEach(() => vi.useRealTimers());

describe("SystemClock", () => {
  it("às 22h30 no Brasil ainda é o mesmo dia, mesmo com o servidor em UTC", () => {
    vi.useFakeTimers({ now: new Date("2026-12-20T01:30:00.000Z") });

    expect(new SystemClock("America/Sao_Paulo").today()).toBe("2026-12-19");
    expect(new SystemClock("UTC").today()).toBe("2026-12-20");
  });
});
