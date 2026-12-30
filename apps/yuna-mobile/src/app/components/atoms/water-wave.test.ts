import { describe, expect, it } from "vitest";
import { REACH, radiusAt, sourcesOf, strengthAt } from "./water-wave";

describe("water wave", () => {
  it("cresce até o alcance e se desmancha sozinha", () => {
    expect(radiusAt(0)).toBeGreaterThan(0);
    expect(radiusAt(1)).toBe(REACH);
    expect(strengthAt(0.5)).toBeLessThan(strengthAt(0.1));
    expect(strengthAt(1)).toBe(0);
  });

  it("volta das bordas de um botão pequeno", () => {
    const sources = sourcesOf({ x: 22, y: 22, width: 44, height: 44 });

    expect(sources.map(({ key }) => key)).toEqual(["touch", "left", "right", "top", "bottom"]);
  });

  it("não volta num cartão largo: a onda some antes", () => {
    const sources = sourcesOf({ x: 30, y: 30, width: 340, height: 60 });

    expect(sources.map(({ key }) => key)).toEqual(["touch"]);
  });
});
