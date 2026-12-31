import { describe, expect, it } from "vitest";
import { beforeCue, reactionsIn, withoutCues } from "./cues.ts";
import { HOW_SHE_REACTS } from "./persona.ts";

describe("marcas de reação", () => {
  it("lê na ordem e tira do texto", () => {
    const text = "[[happy]] Pronto, anotei. [[worried]] A luz está atrasada.";

    expect(reactionsIn(text)).toEqual(["happy", "worried"]);
    expect(withoutCues(text)).toBe("Pronto, anotei. A luz está atrasada.");
  });

  it("apaga a marca inventada, ou a que é só do app, sem reagir", () => {
    const text = "[[dancing]] Oi. [[idle]] Tudo certo.";

    expect(reactionsIn(text)).toEqual([]);
    expect(withoutCues(text)).toBe("Oi. Tudo certo.");
  });

  it("segura a marca que chegou pela metade", () => {
    for (const half of ["Certo. [", "Certo. [[", "Certo. [[hap", "Certo. [[happy]"]) {
      expect(beforeCue(half)).toBe("Certo. ");
    }
    expect(beforeCue("Veja [o link](x)")).toBe("Veja [o link](x)");
  });

  it("ensina à IA só as que ela pode usar", () => {
    expect(HOW_SHE_REACTS).toContain("[[happy]] deu certo ou é boa notícia");
    expect(HOW_SHE_REACTS).not.toContain("[[thinking]]");
  });
});
