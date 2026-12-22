import type { ExpensePlan } from "@prumo/shared/schemas/chat.schema";
import { envelopeSchema } from "@prumo/shared/schemas/envelope.schema";
import { transactionSchema } from "@prumo/shared/schemas/transaction.schema";
import { describe, expect, it } from "vitest";
import { CardAlertsService, type PlanContext } from "./card-alerts.service.ts";
import { type DraftedExpense, ExpensePlanService } from "./expense-plan.service.ts";
import { LedgerService } from "./ledger.service.ts";
import { PhraseService } from "./phrase.service.ts";

const expensePlanService = new ExpensePlanService(
  new CardAlertsService(new LedgerService()),
  new PhraseService(),
);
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

const cardsOf = (plan: ExpensePlan, context: PlanContext) =>
  expensePlanService.evaluatedCards(plan, context);

describe("como o cartão nasce (BR-C04)", () => {
  it("sem aviso, vem marcado, com o envelope sugerido", () => {
    const context = contextWith();

    const [card] = cardsOf(planOf([drafted()], context), context);

    expect(card).toMatchObject({
      isMarked: true,
      blocking: [],
      envelope: groceries,
      suggestedEnvelopeId: "groceries",
      amountInCents: 4500,
      envelopeTotalAfterInCents: 4500,
    });
  });

  it("acha o envelope sem ligar para acento e maiúscula", () => {
    const plan = planOf([drafted({ envelopeName: "mercado" })]);

    expect(expensePlanService.confirmedExpenses(plan)).toEqual([
      { id: "a", amountInCents: 4500, description: "Mercado", envelopeId: "groceries" },
    ]);
  });

  it.each([
    ["sem valor", { amountInCents: null }, "missing-amount"],
    ["sem descrição", { description: "" }, "missing-description"],
    ["sem envelope", { envelopeName: null }, "missing-envelope"],
    ["com envelope que não existe", { envelopeName: "Viagem" }, "missing-envelope"],
  ])("%s, vem bloqueado e desmarcado", (_name, change, blocking) => {
    const context = contextWith();

    const [card] = cardsOf(planOf([drafted(change)], context), context);

    expect(card).toMatchObject({ isMarked: false, blocking: [blocking] });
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

    const [first, second] = cardsOf(plan, context);
    expect(first).toMatchObject({ isMarked: true, attention: [] });
    expect(second).toMatchObject({
      isMarked: false,
      attention: [
        { kind: "over-budget", envelopeName: "Lazer", totalInCents: 11000, budgetInCents: 10000 },
      ],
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

    const [first, second] = cardsOf(changed, context);
    expect(first).toMatchObject({ isMarked: true, wasUnmarkedByNewAlert: false });
    expect(second).toMatchObject({ isMarked: false, wasUnmarkedByNewAlert: true });
  });

  it("avisa quando o saldo ficaria negativo, se o saldo inicial foi informado", () => {
    const context = contextWith({ openingBalanceInCents: 1000 });

    const [card] = cardsOf(planOf([drafted()], context), context);

    expect(card?.attention).toEqual([{ kind: "negative-balance", balanceInCents: -3500 }]);
  });

  it("não fala de saldo enquanto o saldo inicial não foi informado", () => {
    const context = contextWith();

    expect(cardsOf(planOf([drafted()], context), context)[0]?.attention).toEqual([]);
  });

  it("avisa de um gasto igual já gravado hoje", () => {
    const context = contextWith({
      transactions: [
        transactionSchema.parse({
          id: "00000000-0000-4000-8000-000000000001",
          goalId: null,
          taskId: null,
          kind: "expense",
          amountInCents: 4500,
          date: today,
          description: "Feira",
          envelopeId: "groceries",
        }),
      ],
    });

    const [card] = cardsOf(planOf([drafted()], context), context);

    expect(card).toMatchObject({
      isMarked: false,
      attention: [{ kind: "duplicate-today" }],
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
