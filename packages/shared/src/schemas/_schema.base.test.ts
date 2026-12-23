import { describe, expect, it } from "vitest";
import {
  isoDateSchema,
  nonNegativeCentsSchema,
  positiveCentsSchema,
  requiredTextSchema,
} from "./_schema.base.ts";

const reasonsOf = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((issue) => issue.message);

describe("formatos comuns dos schemas", () => {
  it("texto obrigatório sai aparado, e em branco é recusado com o motivo", () => {
    expect(requiredTextSchema("x").parse("  Viagem ")).toBe("Viagem");
    expect(reasonsOf(requiredTextSchema("title-required").safeParse("   "))).toContain(
      "title-required",
    );
  });

  it("dia precisa existir no calendário", () => {
    expect(isoDateSchema("x").safeParse("2028-02-29").success).toBe(true);
    expect(reasonsOf(isoDateSchema("invalid-date").safeParse("2026-02-29"))).toContain(
      "invalid-date",
    );
  });

  it("dinheiro é em centavos inteiros; o positivo recusa zero", () => {
    expect(nonNegativeCentsSchema("x").safeParse(0).success).toBe(true);
    for (const wrong of [0, -1, 1.5, Number.NaN, "10"]) {
      expect(reasonsOf(positiveCentsSchema("invalid-amount").safeParse(wrong))?.[0]).toBe(
        "invalid-amount",
      );
    }
  });
});
