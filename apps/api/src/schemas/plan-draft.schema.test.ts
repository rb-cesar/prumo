import { describe, expect, it } from "vitest";
import { parsePlanDraft } from "./plan-draft.schema.ts";

const callDentist = {
  action: "createTask",
  sourceText: "ligar para a dentista amanhã às 9",
  title: "Ligar para a dentista",
  days: 1,
  time: "09:00",
  done: false,
  amountInCents: null,
  direction: null,
};

describe("parsePlanDraft", () => {
  it("aceita uma tarefa com dias e hora", () => {
    expect(parsePlanDraft({ items: [callDentist] })).toEqual({ items: [callDentist] });
  });

  it("aceita a tarefa sem prazo e com valor", () => {
    const item = {
      ...callDentist,
      days: null,
      time: null,
      amountInCents: 12000,
      direction: "income",
    };

    expect(parsePlanDraft({ items: [item] })).toEqual({ items: [item] });
  });

  it("junta gasto, tarefa e o que o app não sabe fazer no mesmo rascunho", () => {
    const expense = {
      action: "createExpense",
      sourceText: "paguei 45 no mercado",
      description: "Mercado",
      amountInCents: 4500,
      envelopeName: "Mercado",
    };
    const unsupported = { action: "unsupported", sourceText: "quanto gastei?" };

    expect(parsePlanDraft({ items: [expense, callDentist, unsupported] })?.items).toHaveLength(3);
  });

  it.each([
    ["dias em texto", { days: "amanhã" }],
    ["hora que não é texto", { time: 930 }],
    ["valor negativo", { amountInCents: -100 }],
    ["valor com centavos quebrados", { amountInCents: 10.5 }],
    ["sentido que não existe", { direction: "transfer" }],
    ["sem o pedaço da frase", { sourceText: undefined }],
  ])("recusa a tarefa com %s", (_name, change) => {
    expect(parsePlanDraft({ items: [{ ...callDentist, ...change }] })).toBeNull();
  });

  it("recusa uma resposta que não é um rascunho", () => {
    expect(parsePlanDraft("não sei")).toBeNull();
    expect(parsePlanDraft({ items: [{ action: "deleteEverything", sourceText: "x" }] })).toBeNull();
  });
});
