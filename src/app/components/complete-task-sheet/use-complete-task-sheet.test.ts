import { describe, expect, it } from "vitest";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { completionPreview } from "./use-complete-task-sheet";

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

describe("completionPreview", () => {
  it("mostra o envelope depois de lançar, com a situação", () => {
    const preview = completionPreview({
      kind: "expense",
      envelope: groceries,
      spentAfterInCents: 108420,
      status: "near-limit",
    });

    expect(preview).toEqual({
      kind: "expense",
      envelopeName: "Mercado",
      afterText: "R$ 1.084 de R$ 1.100",
      fillRatio: 108420 / 110000,
      status: "near-limit",
    });
  });

  it("sem envelope escolhido, não mostra o efeito", () => {
    expect(completionPreview(null)).toBeNull();
  });

  it("na receita, mostra o saldo em conta antes e depois", () => {
    const preview = completionPreview({
      kind: "income",
      balanceNowInCents: 330000,
      balanceAfterInCents: 390000,
    });

    expect(preview).toEqual({
      kind: "income",
      balanceNowText: "R$ 3.300,00",
      balanceAfterText: "R$ 3.900,00",
    });
  });
});
