import { describe, expect, it } from "vitest";
import { envelopeSchema } from "../../../../schemas/envelope.schema";
import type { DraftedExpense, ExpensePlan } from "../../../../schemas/expense-plan.schema";
import { newTransactionSchema } from "../../../../schemas/transaction.schema";
import type { PlanContext } from "../../../../services/card-alerts.service";
import { ExpensePlanService } from "../../../../services/expense-plan.service";
import { ExpenseCards } from "./expense-cards";

const expensePlanService = new ExpensePlanService();
const today = "2026-11-13";

const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 100000,
  isFixed: false,
});
const leisure = envelopeSchema.parse({
  id: "leisure",
  name: "Lazer",
  budgetInCents: 10000,
  isFixed: false,
});

function contextWith(change: Partial<PlanContext> = {}): PlanContext {
  return {
    envelopes: [groceries, leisure],
    transactions: [],
    openingBalanceInCents: null,
    today,
    ...change,
  };
}

function drafted(change: Partial<DraftedExpense> = {}): DraftedExpense {
  return {
    id: "a",
    sourceText: "paguei 45 no mercado",
    description: "Mercado",
    amountInCents: 4500,
    envelopeName: "Mercado",
    ...change,
  };
}

const movie = (id: string, amountInCents: number) =>
  drafted({
    id,
    description: "Cinema",
    sourceText: "cinema",
    envelopeName: "Lazer",
    amountInCents,
  });

function planOf(expenses: DraftedExpense[], context = contextWith(), phrase = "") {
  return expensePlanService.add([], phrase, expenses, context);
}

const markedIds = (plan: ExpensePlan) =>
  expensePlanService.confirmedExpenses(plan).map((expense) => expense.id);

describe("como o cartão nasce (BR-C04)", () => {
  it("sem aviso, vem marcado, com o envelope sugerido", () => {
    const context = contextWith();

    const [card] = new ExpenseCards(planOf([drafted()], context)).toViews(context);

    expect(card).toMatchObject({
      isMarked: true,
      isBlocked: false,
      detailText: "Mercado (sugestão) · hoje",
      formattedAmount: "R$ 45,00",
      afterSavingText: "Depois de gravar: Mercado R$ 45 de R$ 1.000.",
    });
  });

  it("acha o envelope sem ligar para acento e maiúscula", () => {
    const plan = planOf([drafted({ envelopeName: "mercado" })]);

    expect(expensePlanService.confirmedExpenses(plan)).toEqual([
      { id: "a", amountInCents: 4500, description: "Mercado", envelopeId: "groceries" },
    ]);
  });

  it.each([
    ["sem valor", { amountInCents: null }, "Falta resolver: informe o valor."],
    ["sem descrição", { description: "" }, "Falta resolver: escreva uma descrição."],
    ["sem envelope", { envelopeName: null }, "Falta resolver: escolha o envelope."],
    [
      "com envelope que não existe",
      { envelopeName: "Viagem" },
      "Falta resolver: escolha o envelope.",
    ],
  ])("%s, vem bloqueado e desmarcado", (_name, change, blockingText) => {
    const context = contextWith();

    const [card] = new ExpenseCards(planOf([drafted(change)], context)).toViews(context);

    expect(card).toMatchObject({ isMarked: false, isBlocked: true, blockingText });
  });

  it("não deixa marcar um cartão bloqueado", () => {
    const context = contextWith();
    const plan = planOf([drafted({ envelopeName: null })], context);

    const toggled = expensePlanService.toggle(plan, "a", context);

    expect(expensePlanService.markedCount(toggled)).toBe(0);
  });

  it("marca sozinho quando a pessoa resolve o que faltava e não sobra aviso", () => {
    const context = contextWith();
    const plan = planOf([drafted({ envelopeName: null })], context);

    const solved = expensePlanService.change(plan, "a", { envelopeId: "groceries" }, context);

    expect(markedIds(solved)).toEqual(["a"]);
  });

  it("não remarca um cartão que a pessoa desmarcou, quando ela o ajusta", () => {
    const context = contextWith();
    const plan = expensePlanService.toggle(planOf([drafted()], context), "a", context);

    const changed = expensePlanService.change(plan, "a", { description: "Feira" }, context);

    expect(expensePlanService.markedCount(changed)).toBe(0);
  });
});

describe("avisos de atenção (BR-C03)", () => {
  it("olham o conjunto: avisa no gasto que passa do limite junto com o anterior", () => {
    const context = contextWith();

    const plan = planOf([movie("a", 6000), movie("b", 5000)], context);

    const [first, second] = new ExpenseCards(plan).toViews(context);
    expect(first).toMatchObject({ isMarked: true, attentionTexts: [] });
    expect(second).toMatchObject({
      isMarked: false,
      attentionTexts: ["Com este gasto, Lazer vai a R$ 110,00 de R$ 100,00, acima do limite."],
    });
  });

  it("deixa marcar mesmo com o aviso, e continua marcado", () => {
    const context = contextWith();
    const plan = planOf([movie("a", 6000), movie("b", 5000)], context);

    expect(markedIds(expensePlanService.toggle(plan, "b", context))).toEqual(["a", "b"]);
  });

  it("desmarca com destaque o cartão marcado que ganha um aviso novo", () => {
    const context = contextWith();
    const plan = planOf([movie("a", 6000), movie("b", 3000)], context);

    const changed = expensePlanService.change(plan, "a", { amountText: "80" }, context);

    const [first, second] = new ExpenseCards(changed).toViews(context);
    expect(first).toMatchObject({ isMarked: true, wasUnmarkedByNewAlert: false });
    expect(second).toMatchObject({ isMarked: false, wasUnmarkedByNewAlert: true });
  });

  it("avisa quando o saldo ficaria negativo, se o saldo inicial foi informado", () => {
    const context = contextWith({ openingBalanceInCents: 1000 });

    const [card] = new ExpenseCards(planOf([drafted()], context)).toViews(context);

    expect(card?.attentionTexts).toEqual(["O saldo em conta ficaria negativo: −R$ 35,00."]);
  });

  it("não fala de saldo enquanto o saldo inicial não foi informado", () => {
    const context = contextWith();

    expect(
      new ExpenseCards(planOf([drafted()], context)).toViews(context)[0]?.attentionTexts,
    ).toEqual([]);
  });

  it("avisa de um gasto igual já gravado hoje", () => {
    const context = contextWith({
      transactions: [
        newTransactionSchema.parse({
          id: "old",
          kind: "expense",
          amountInCents: 4500,
          date: today,
          description: "Feira",
          envelopeId: "groceries",
        }),
      ],
    });

    const [card] = new ExpenseCards(planOf([drafted()], context)).toViews(context);

    expect(card).toMatchObject({
      isMarked: false,
      attentionTexts: ["Já há um gasto de hoje com este valor neste envelope."],
    });
  });

  const said = (id: string, sourceText: string, amountInCents: number) => ({
    ...movie(id, amountInCents),
    sourceText,
  });

  it.each([
    ["o outro dia vale para os gastos ditos depois", ["ontem gastei 20", "10 num café"], []],
    ["não vale para o que foi dito antes", ["gastei 20", "ontem gastei 10"], ["a"]],
    ["deixa de valer quando a pessoa fala em hoje", ["ontem gastei 20", "hoje gastei 10"], ["b"]],
  ])("%s", (_name, [firstSaid = "", secondSaid = ""], expectedMarked) => {
    const context = contextWith();

    const plan = planOf(
      [said("a", firstSaid, 2000), said("b", secondSaid, 1000)],
      context,
      `${firstSaid} e ${secondSaid}`,
    );

    expect(markedIds(plan)).toEqual(expectedMarked);
  });

  it("avisa em todos quando o motor não diz de qual gasto era o outro dia", () => {
    const context = contextWith();

    const plan = planOf([drafted(), movie("b", 2000)], context, "ontem: mercado e cinema");

    expect(expensePlanService.markedCount(plan)).toBe(0);
  });
});

describe("confirmar", () => {
  it("leva só os cartões marcados", () => {
    const context = contextWith();
    const born = planOf([drafted(), movie("b", 2000)], context);

    const plan = expensePlanService.toggle(born, "a", context);

    expect(markedIds(plan)).toEqual(["b"]);
  });

  it("uma frase nova acrescenta cartões sem desfazer o que já estava marcado ou não", () => {
    const context = contextWith();
    const plan = expensePlanService.toggle(planOf([drafted()], context), "a", context);

    const withMore = expensePlanService.add(plan, "20 no cinema", [movie("b", 2000)], context);

    expect(withMore).toHaveLength(2);
    expect(markedIds(withMore)).toEqual(["b"]);
  });

  it("aponta o valor dito que não entrou em cartão nenhum", () => {
    const plan = planOf([drafted()]);

    expect(expensePlanService.amountsLeftOut(plan, [4500, 4500, 1200])).toEqual([4500, 1200]);
  });
});

describe("como os cartões ficaram, para o histórico", () => {
  it("devolve os pedidos na ordem, com as correções e a marca de cada um", () => {
    const context = contextWith();
    const born = planOf([drafted(), movie("b", 2000)], context);
    const correction = { description: " Feira ", amountText: "54,00", envelopeId: "leisure" };

    const corrected = expensePlanService.change(born, "a", correction, context);
    const plan = expensePlanService.toggle(corrected, "b", context);

    expect(expensePlanService.reviewedCards(plan, ["b", "a"], context)).toMatchObject([
      { description: "Cinema", amountInCents: 2000, envelopeName: "Lazer", wasMarked: false },
      { description: "Feira", amountInCents: 5400, envelopeName: "Lazer" },
    ]);
  });

  it("o que a pessoa não preencheu fica em branco", () => {
    const context = contextWith();
    const plan = planOf([drafted({ amountInCents: null, envelopeName: null })], context);

    expect(expensePlanService.reviewedCards(plan, ["a"], context)).toEqual([
      { description: "Mercado", amountInCents: null, envelopeName: null, wasMarked: false },
    ]);
  });
});
