import { describe, expect, it } from "vitest";
import { hourlyTimes } from "./routine-times.ts";

describe("hourlyTimes", () => {
  it("vai de hora em hora, com os dois extremos", () => {
    const times = hourlyTimes({ from: "07:00", to: "22:00" });

    expect(times).toHaveLength(16);
    expect(times.at(0)).toBe("07:00");
    expect(times.at(-1)).toBe("22:00");
  });

  it("mantém os minutos do começo e para antes de passar do fim", () => {
    expect(hourlyTimes({ from: "07:30", to: "09:00" })).toEqual(["07:30", "08:30"]);
  });
});
