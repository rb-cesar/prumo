import { describe, expect, it } from "vitest";
import { parseText, parseValue, previewOf, writtenOf } from "./written-value.ts";

describe("o que se escreve num campo", () => {
  it("um campo sozinho é o dado que chega; misturado, um texto montado", () => {
    expect(parseText("{titulo}")).toEqual({ from: "field", name: "titulo" });
    expect(parseText("Pagar {titulo}")).toEqual({
      from: "template",
      parts: [{ text: "Pagar " }, { field: "titulo", kind: "text" }],
    });
    expect(parseText("")).toBeNull();
  });

  it("volta a ser o mesmo texto", () => {
    for (const written of ["{a}", "Conta {a} de {b}", "fixo"]) {
      expect(writtenOf(parseText(written))).toBe(written);
    }
  });

  it("lê data e número do jeito brasileiro", () => {
    expect(parseValue("5/1/2027", "date")).toEqual({ from: "fixed", value: "2027-01-05" });
    expect(parseValue("1.234,50", "number")).toEqual({ from: "fixed", value: 1234.5 });
    expect(writtenOf(parseValue("05/01/2027", "date"))).toBe("05/01/2027");
  });

  it("mostra como fica com o exemplo", () => {
    expect(previewOf("Pagar {titulo}", { titulo: "Luz" })).toBe("Pagar Luz");
    expect(previewOf("sem campo", {})).toBeNull();
  });
});
