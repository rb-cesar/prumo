import { placeAfter } from "trama-engine/editor";
import { describe, expect, it } from "vitest";
import { fitView, hitTest, inWorld, onScreen, zoomAround } from "./geometry";

const shapes = [
  { id: "a", ports: ["out"] as const },
  { id: "b", ports: ["out"] as const },
];
const positions = { a: { x: 0, y: 0 }, b: { x: 116, y: 138 } };
const links = [{ from: "a", port: "out" as const, to: "b" }];
const at = (x: number, y: number) => hitTest({ x, y }, shapes, links, positions);

describe("o toque no diagrama", () => {
  it("acha o card, a saída, o + da ponta e o fio", () => {
    expect(at(40, 40)).toEqual({ kind: "node", id: "a" });
    expect(at(90, 44)).toEqual({ kind: "port", id: "a", port: "out" });
    expect(at(116 + 88 + 44, 138 + 44)).toEqual({ kind: "port", id: "b", port: "out" });
    expect(at(102, 113)).toEqual({ kind: "wire", index: 0 });
    expect(at(400, 400)).toEqual({ kind: "background" });
  });

  it("o zoom deixa parado o ponto entre os dedos", () => {
    const view = { x: 10, y: 20, k: 1 };
    const center = { x: 100, y: 200 };
    const zoomed = zoomAround(view, 1.5, center);
    expect(onScreen(inWorld(center, view), zoomed)).toEqual(center);
  });

  it("põe o card seguinte em degrau e enquadra tudo", () => {
    expect(placeAfter([{ x: 0, y: 0 }], { x: 0, y: 0 }, "out")).toEqual({ x: 116, y: 138 });
    expect(
      fitView(
        [
          { x: 0, y: 0 },
          { x: 600, y: 0 },
        ],
        390,
        700,
      ).k,
    ).toBeLessThan(1);
  });
});
