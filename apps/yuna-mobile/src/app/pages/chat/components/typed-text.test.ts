import { describe, expect, it } from "vitest";
import { LETTER_FADE_IN_MS } from "@/app/styles/motion";
import { advance, isTyping, partsOf, startTyping } from "./typed-text";

describe("typed text", () => {
  it("cada letra nova entra transparente e vai firmando", () => {
    const first = advance(startTyping(0), "Oi", 1000);
    const second = advance(first, "Oi", 1000 + LETTER_FADE_IN_MS / 2);

    expect(partsOf(first, "Oi")).toEqual({
      solid: "",
      fading: [{ key: 0, text: "O", opacity: 0 }],
    });
    expect(partsOf(second, "Oi").fading.map((part) => part.opacity)).toEqual([0.5, 0]);
  });

  it("para quando tudo já apareceu por inteiro", () => {
    let typed = startTyping(0);
    let now = 0;
    while (isTyping(typed, "Pronto.")) {
      now += 24;
      typed = advance(typed, "Pronto.", now);
    }

    expect(partsOf(typed, "Pronto.")).toEqual({ solid: "Pronto.", fading: [] });
  });

  it("a resposta guardada aparece inteira, sem surgir de novo", () => {
    const stored = startTyping("Pronto.".length);

    expect(isTyping(stored, "Pronto.")).toBe(false);
    expect(partsOf(stored, "Pronto.")).toEqual({ solid: "Pronto.", fading: [] });
  });
});
