import { describe, expect, it } from "vitest";
import { chooseChatEngine } from "./chat-engine";

describe("chooseChatEngine", () => {
  it("usa o modelo só quando a APK de teste pede e há um aparelho", () => {
    expect(chooseChatEngine({ requestedEngine: "modelo", platform: "android" })).toBe(
      "trained-model",
    );
  });

  it.each([
    { requestedEngine: undefined, platform: "android" },
    { requestedEngine: "regras", platform: "android" },
    { requestedEngine: "modelo", platform: "web" },
  ])("nos outros casos ficam as regras: %o", (situation) => {
    expect(chooseChatEngine(situation)).toBe("rules");
  });
});
