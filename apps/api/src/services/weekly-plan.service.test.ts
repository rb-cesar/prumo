import { describe, expect, it } from "vitest";
import { envelope, expense, income } from "../tests/finances.ts";
import { CycleService } from "./cycle.service.ts";
import { LedgerService } from "./ledger.service.ts";
import { WeeklyPlanService } from "./weekly-plan.service.ts";

const service = new WeeklyPlanService(new LedgerService(), new CycleService());

const novemberEnvelopes = [
  envelope("housing", 2200, true),
  envelope("groceries", 1100),
  envelope("transport", 450),
  envelope("leisure", 400),
  envelope("health", 300),
  envelope("subscriptions", 150),
  envelope("dining", 450),
];

describe("WeeklyPlanService (BR-H03)", () => {
  it("é a soma dos envelopes do dia a dia ÷ dias do mês × 7, sem contar os fixos", () => {
    const plan = service.of(novemberEnvelopes, "2026-11-25");

    expect(plan.perWeekInCents).toBe(66500);
    expect(plan.everydayEnvelopeIds).not.toContain("housing");
    expect(plan.everydayEnvelopeIds).toHaveLength(6);
  });

  it("usa os dias reais do mês e arredonda para baixo", () => {
    expect(service.of([envelope("groceries", 1000)], "2027-02-10").perWeekInCents).toBe(25000);
    expect(service.of([envelope("groceries", 1000)], "2026-11-10").perWeekInCents).toBe(23333);
  });

  it("sem envelope do dia a dia, o plano é zero", () => {
    const plan = service.of([envelope("housing", 2200, true)], "2026-11-25");

    expect(plan.perWeekInCents).toBe(0);
    expect(service.toneFor(plan, 0)).toBe("ok");
    expect(service.fillRatioFor(plan, 5000)).toBe(0);
  });

  it("é verde, amarelo a partir de 85% e vermelho acima do plano", () => {
    const plan = service.of([envelope("groceries", 1000)], "2027-02-10");

    expect(service.toneFor(plan, 21249)).toBe("ok");
    expect(service.toneFor(plan, 21250)).toBe("near");
    expect(service.toneFor(plan, 25000)).toBe("near");
    expect(service.toneFor(plan, 25001)).toBe("over");
  });

  it("enche a barra no máximo até o fim", () => {
    const plan = service.of([envelope("groceries", 1000)], "2027-02-10");

    expect(service.fillRatioFor(plan, 12500)).toBe(0.5);
    expect(service.fillRatioFor(plan, 99999)).toBe(1);
  });
});

describe("WeeklyPlanService.spentIn", () => {
  it("soma só os gastos do dia a dia feitos dentro do período, contando as pontas", () => {
    const transactions = [
      expense("primeiro dia", "groceries", 100, "2026-11-22"),
      expense("último dia", "leisure", 200, "2026-11-28"),
      expense("fixo", "housing", 400, "2026-11-23"),
      expense("antes", "groceries", 800, "2026-11-21"),
      income("entrada", 1600, "2026-11-23"),
    ];
    const plan = service.of(novemberEnvelopes, "2026-11-25");

    expect(service.spentIn(plan, transactions, { start: "2026-11-22", end: "2026-11-28" })).toBe(
      300,
    );
  });
});

describe("WeeklyPlanService.currentWeekOf (BR-H07)", () => {
  // Plano semanal: (1.100 + 400) ÷ 30 × 7 = R$ 350.
  const envelopes = [
    envelope("housing", 2200, true),
    envelope("groceries", 1100),
    envelope("leisure", 400),
  ];
  const weekOf = (...transactions: ReturnType<typeof expense>[]) =>
    service.currentWeekOf(envelopes, transactions, "2026-11-25");

  it("soma o dia a dia do ciclo de hoje e compara com o plano semanal", () => {
    const week = weekOf(
      expense("a", "groceries", 20000, "2026-11-22"),
      expense("b", "leisure", 10000, "2026-11-24"),
    );

    expect(week).toEqual({
      spentInCents: 30000,
      planInCents: 35000,
      fillRatio: 300 / 350,
      tone: "near",
    });
  });

  it("não conta moradia, nem gasto de outra semana", () => {
    const week = weekOf(
      expense("a", "housing", 90000, "2026-11-23"),
      expense("b", "groceries", 50000, "2026-11-21"),
      expense("c", "groceries", 5000, "2026-11-23"),
    );

    expect([week.spentInCents, week.tone]).toEqual([5000, "ok"]);
  });
});
