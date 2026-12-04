import { describe, expect, it } from "vitest";
import { ChatEngineChoice } from "./chat-engine";

describe("ChatEngineChoice", () => {
  it("usa o modelo só quando a APK de teste pede e há um aparelho", () => {
    expect(new ChatEngineChoice({ requestedEngine: "modelo", platform: "android" }).engine).toBe(
      "trained-model",
    );
  });

  it("usa o modelo do llama-server só quando o navegador do PC pede", () => {
    expect(new ChatEngineChoice({ requestedEngine: "servidor", platform: "web" }).engine).toBe(
      "trained-model",
    );
  });

  it.each([
    { requestedEngine: undefined, platform: "android" },
    { requestedEngine: undefined, platform: "web" },
    { requestedEngine: "regras", platform: "android" },
    { requestedEngine: "modelo", platform: "web" },
    { requestedEngine: "servidor", platform: "android" },
  ])("nos outros casos ficam as regras: %o", (situation) => {
    expect(new ChatEngineChoice(situation).engine).toBe("rules");
  });
});
