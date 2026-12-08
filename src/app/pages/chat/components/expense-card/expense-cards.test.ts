import { describe, expect, it } from "vitest";
import type { EvaluatedCard } from "@/controllers/chat.controller";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { expenseCardViews } from "./expense-cards";

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 100000,
  isFixed: false,
});

function evaluated(change: Partial<EvaluatedCard> = {}): EvaluatedCard {
  return {
    id: "a",
    description: "Mercado",
    amountText: "45,00",
    amountInCents: 4500,
    envelopeId: "groceries",
    envelope: groceries,
    suggestedEnvelopeId: "groceries",
    isMarked: true,
    wasUnmarkedByNewAlert: false,
    blocking: [],
    attention: [],
    envelopeTotalAfterInCents: 4500,
    ...change,
  };
}

function viewOf(change: Partial<EvaluatedCard> = {}) {
  const [view] = expenseCardViews([evaluated(change)]);
  if (view === undefined) throw new Error("não há cartão");
  return view;
}

describe("expenseCardViews", () => {
  it("mostra o envelope sugerido, o valor e como o envelope fica", () => {
    expect(viewOf()).toMatchObject({
      title: "Mercado",
      isBlocked: false,
      blockingText: null,
      detailText: "Mercado (sugestão) · hoje",
      formattedAmount: "R$ 45,00",
      afterSavingText: "Depois de gravar: Mercado R$ 45 de R$ 1.000.",
    });
  });

  it("não chama de sugestão o envelope que a pessoa escolheu", () => {
    expect(viewOf({ suggestedEnvelopeId: null }).detailText).toBe("Mercado · hoje");
  });

  it("sem nada preenchido, diz tudo o que falta", () => {
    const view = viewOf({
      description: " ",
      amountInCents: null,
      envelopeId: null,
      envelope: null,
      suggestedEnvelopeId: null,
      isMarked: false,
      blocking: ["missing-amount", "missing-description", "missing-envelope"],
      envelopeTotalAfterInCents: null,
    });

    expect(view).toMatchObject({
      title: "Gasto",
      isBlocked: true,
      missingAmount: true,
      missingDescription: true,
      blockingText: "Falta resolver: informe o valor, escreva uma descrição, escolha o envelope.",
      detailText: "hoje",
      formattedAmount: "R$ —",
      afterSavingText: null,
    });
  });

  it.each([
    [
      { kind: "another-day" } as const,
      "Você falou de outro dia, mas o gasto será gravado com a data de hoje.",
    ],
    [
      {
        kind: "over-budget",
        envelopeName: "Lazer",
        totalInCents: 11000,
        budgetInCents: 10000,
      } as const,
      "Com este gasto, Lazer vai a R$ 110,00 de R$ 100,00, acima do limite.",
    ],
    [
      { kind: "negative-balance", balanceInCents: -3500 } as const,
      "O saldo em conta ficaria negativo: −R$ 35,00.",
    ],
    [{ kind: "duplicate-today" } as const, "Já há um gasto de hoje com este valor neste envelope."],
  ])("diz o aviso $kind", (alert, text) => {
    expect(viewOf({ attention: [alert] }).attentionTexts).toEqual([text]);
  });
});
