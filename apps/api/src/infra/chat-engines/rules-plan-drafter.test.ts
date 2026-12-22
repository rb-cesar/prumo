import { describe, expect, it } from "vitest";
import { parsePlanDraft } from "../../schemas/plan-draft.schema.ts";
import { RulesPlanDrafter } from "./rules-plan-drafter.ts";

const envelopeNames = [
  "Moradia",
  "Mercado",
  "Transporte",
  "Lazer",
  "Saúde",
  "Assinaturas",
  "Restaurantes",
];

/**
 * Cada gasto como "descrição | centavos | envelope"; cada tarefa como "tarefa: título | dias | hora |
 * centavos | sentido"; o que ele não sabe fazer, como "?: trecho".
 */
async function understand(phrase: string): Promise<string[]> {
  const { response } = await new RulesPlanDrafter().draftPlan({
    phrase,
    today: "2026-11-13",
    envelopeNames,
  });
  const draft = parsePlanDraft(response);
  if (draft === null) throw new Error("rascunho fora do formato");
  return draft.items.map((item) => {
    if (item.action === "unsupported") return `?: ${item.sourceText}`;
    if (item.action === "createTask") {
      const { title, days, time, amountInCents, direction } = item;
      return `tarefa: ${title} | ${days} | ${time} | ${amountInCents} | ${direction}`;
    }
    return `${item.description} | ${item.amountInCents} | ${item.envelopeName}`;
  });
}

describe("motor provisório de regras", () => {
  it.each([
    ["paguei 45 no mercado", ["Mercado | 4500 | Mercado"]],
    [
      "gastei 15 num sorvete e 40 no cinema",
      ["Sorvete | 1500 | Restaurantes", "Cinema | 4000 | Lazer"],
    ],
    [
      "paguei 45 no mercado, 40 no cinema e 12 num negócio ali",
      ["Mercado | 4500 | Mercado", "Cinema | 4000 | Lazer", "Negócio ali | 1200 | null"],
    ],
    ["Acabei de pagar um sorvete de R$15", ["Sorvete | 1500 | Restaurantes"]],
    ["paguei a conta de luz de R$200 hoje", ["Conta de luz | 20000 | Moradia"]],
    ["comprei pão e leite por 12,50", ["Pão e leite | 1250 | Mercado"]],
    ["ontem gastei 30 reais na farmácia.", ["Farmácia | 3000 | Saúde"]],
    ["uber 18", ["Uber | 1800 | Transporte"]],
    ["almocei por 32", ["Almoço | 3200 | Restaurantes"]],
    ["paguei a luz", ["Luz | null | Moradia"]],
    ["comprei 2 camisas por 90", ["2 camisas | 9000 | null"]],
    ["paguei 1.200,00 de aluguel", ["Aluguel | 120000 | Moradia"]],
  ])("entende '%s'", async (phrase, expected) => {
    expect(await understand(phrase)).toEqual(expected);
  });

  it.each([
    "me lembra da academia toda segunda",
    "recebi 500 de um freela",
    "guarda 200 na viagem",
    "na verdade foi 54",
    "quanto gastei esse mês?",
    "bom dia",
  ])("diz que não sabe fazer '%s'", async (phrase) => {
    expect(await understand(phrase)).toEqual([`?: ${phrase}`]);
  });

  it("separa o gasto do que não sabe fazer", async () => {
    expect(await understand("paguei 45 no mercado e preciso ligar pro banco")).toEqual([
      "Mercado | 4500 | Mercado",
      "tarefa: preciso ligar pro banco | null | null | null | null",
    ]);
  });

  it.each([
    ["preciso ligar pro banco", "tarefa: preciso ligar pro banco | null | null | null | null"],
    [
      "tenho que ligar para a dentista amanhã",
      "tarefa: tenho que ligar para a dentista amanhã | 1 | null | null | null",
    ],
    [
      "preciso entregar o relatório depois de amanhã",
      "tarefa: preciso entregar o relatório depois de amanhã | 2 | null | null | null",
    ],
    [
      "preciso ligar para minha mãe às 20h30",
      "tarefa: preciso ligar para minha mãe às 20h30 | null | 20:30 | null | null",
    ],
    [
      "tenho de buscar o carro hoje às 9",
      "tarefa: tenho de buscar o carro hoje às 9 | 0 | 09:00 | null | null",
    ],
    [
      "preciso pagar 80 da internet",
      "tarefa: preciso pagar 80 da internet | null | null | 8000 | expense",
    ],
    [
      "preciso receber 300 do cliente amanhã",
      "tarefa: preciso receber 300 do cliente amanhã | 1 | null | 30000 | income",
    ],
  ])("entende a tarefa '%s'", async (phrase, expected) => {
    expect(await understand(phrase)).toEqual([expected]);
  });

  it("separa duas tarefas ligadas por 'e'", async () => {
    expect(
      await understand("preciso ligar para minha mãe às 20h30 e tenho que pagar 80 da internet"),
    ).toEqual([
      "tarefa: preciso ligar para minha mãe às 20h30 | null | 20:30 | null | null",
      "tarefa: tenho que pagar 80 da internet | null | null | 8000 | expense",
    ]);
  });

  it("não escolhe valor quando há dois candidatos e nenhum é claro", async () => {
    expect(await understand("gastei 2 de 30 na feira")).toEqual([
      expect.stringContaining("| null | Mercado"),
    ]);
  });
});
