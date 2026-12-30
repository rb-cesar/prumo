import { describe, expect, it } from "vitest";
import { REACH, radiusAt, strengthAt } from "./water-wave";

describe("water wave", () => {
  it("cresce até o alcance e se desmancha sozinha", () => {
    expect(radiusAt(0)).toBeGreaterThan(0);
    expect(radiusAt(1)).toBe(REACH);
    expect(strengthAt(0.5)).toBeLessThan(strengthAt(0.1));
    expect(strengthAt(1)).toBe(0);
  });
});
