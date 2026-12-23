import type { EvaluatedExpenseCard } from "@prumo/shared/schemas/chat.schema";
import { describe, expect, it } from "vitest";
import { expenseCard } from "@/tests/chat";
import { expenseCardMapper } from "./expense-card.mapper";

function viewOf(change: Partial<EvaluatedExpenseCard> = {}) {
  const [view] = expenseCardMapper.toViews([expenseCard(change)], {});
  if (view === undefined) throw new Error("não há cartão");
  return view;
}

describe("expenseCardMapper", () => {
  it("mostra o envelope sugerido, o valor e como o envelope fica", () => {
    expect(viewOf()).toMatchObject({
      title: "Mercado",
      isBlocked: false,
      blockingText: null,
      detailText: "Mercado (sugestão) · hoje",
      formattedAmount: "R$ 45,00",
      afterSavingText: "Depois de gravar: Mercado R$ 45 de R$ 1.100.",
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

  it("o que está sendo digitado vale antes de a API responder", () => {
    const edits = { "expense-1": { description: "Feira", amountText: "54" } };

    const [view] = expenseCardMapper.toViews([expenseCard()], edits);

    expect(view).toMatchObject({ title: "Feira", amountText: "54" });
  });
});
