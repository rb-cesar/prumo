import { describe, expect, it } from "vitest";
import { newFlowName } from "./flow-name";

describe("newFlowName", () => {
  it.each([
    [[], "Fluxo 1"],
    [["Avisos", "Fluxo 1"], "Fluxo 3"],
    [["Fluxo 2"], "Fluxo 3"],
  ])("depois de %j vem %s", (takenNames, name) => {
    expect(newFlowName(takenNames)).toBe(name);
  });
});
