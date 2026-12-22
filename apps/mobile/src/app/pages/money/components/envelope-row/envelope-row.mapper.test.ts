import type { EnvelopeStatus } from "@prumo/shared/schemas/finance.schema";
import { describe, expect, it } from "vitest";
import { groceries } from "@/tests/finances";
import { envelopeRowMapper } from "./envelope-row.mapper";

function rowOf(spentInCents: number, status: EnvelopeStatus) {
  const remainingInCents = groceries.budgetInCents - spentInCents;
  return envelopeRowMapper.toView({ ...groceries, spentInCents, remainingInCents, status });
}

describe("envelopeRowMapper (BR-F04)", () => {
  it("mostra quanto resta e a barra proporcional", () => {
    expect(rowOf(55000, "ok")).toMatchObject({
      spentText: "R$ 550",
      budgetText: "R$ 1.100",
      fillRatio: 0.5,
      statusChip: { text: "Restam R$ 550,00", tone: null },
    });
  });

  it("avisa quando está perto do limite", () => {
    expect(rowOf(95000, "near-limit").statusChip).toEqual({
      text: "Restam R$ 150,00",
      tone: "near",
    });
  });

  it("mostra o excesso, positivo, quando estoura, com a barra cheia", () => {
    const row = rowOf(113500, "over-budget");

    expect(row.statusChip).toEqual({ text: "Estourou R$ 35,00", tone: "neg" });
    expect(row.fillRatio).toBe(1);
  });
});
