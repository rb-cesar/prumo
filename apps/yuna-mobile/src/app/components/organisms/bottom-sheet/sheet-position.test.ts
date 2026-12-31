import { describe, expect, it } from "vitest";
import { positionAfterDrag } from "./sheet-position";

const sizes = { rest: 400, full: 800, velocity: 0 };

describe("positionAfterDrag", () => {
  it("puxar para cima abre em tela inteira", () => {
    expect(positionAfterDrag({ ...sizes, from: "rest", moved: -100 })).toBe("full");
    expect(positionAfterDrag({ ...sizes, from: "rest", moved: -10, velocity: -900 })).toBe("full");
  });

  it("um arrasto curto volta para onde estava", () => {
    expect(positionAfterDrag({ ...sizes, from: "rest", moved: -30 })).toBe("rest");
    expect(positionAfterDrag({ ...sizes, from: "rest", moved: 60 })).toBe("rest");
    expect(positionAfterDrag({ ...sizes, from: "full", moved: 30 })).toBe("full");
  });

  it("da tela inteira, descer volta ao tamanho de antes, e só descendo mais fecha", () => {
    expect(positionAfterDrag({ ...sizes, from: "full", moved: 200 })).toBe("rest");
    expect(positionAfterDrag({ ...sizes, from: "full", moved: 600 })).toBe("closed");
  });

  it("do repouso, puxar bastante para baixo fecha", () => {
    expect(positionAfterDrag({ ...sizes, from: "rest", moved: 200 })).toBe("closed");
  });
});
