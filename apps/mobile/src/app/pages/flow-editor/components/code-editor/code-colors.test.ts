import { describe, expect, it } from "vitest";
import { colorCode, signatureOf } from "./code-colors";

const colored = (code: string) =>
  colorCode(code, ["valor"])
    .filter((piece) => piece.kind !== "plain")
    .map(({ text, kind }) => [text, kind]);

describe("colorCode", () => {
  it("dá uma cor a cada tipo de pedaço", () => {
    expect(colored('return valor * 2 + "a"; // fim')).toEqual([
      ["return", "keyword"],
      ["valor", "argument"],
      ["2", "number"],
      ['"a"', "string"],
      ["// fim", "comment"],
    ]);
  });

  it("não confunde uma propriedade com o argumento de mesmo nome", () => {
    expect(colored("x.valor")).toEqual([]);
    expect(colored("[...valor]")).toEqual([["valor", "argument"]]);
  });

  it.each(['"aberto', "a /* sem fim", "1 / 2 / `x", "çã 😀"])("não perde nada de %s", (code) => {
    expect(
      colorCode(code, [])
        .map((piece) => piece.text)
        .join(""),
    ).toBe(code);
  });
});

describe("signatureOf", () => {
  it("mostra cada argumento com o exemplo do que chega", () => {
    expect(signatureOf(["titulo", "valor"], { titulo: "Tinta", valor: 240 })).toBe(
      'function tratar({\n  titulo, // "Tinta"\n  valor   // 240\n}) {',
    );
  });
});
