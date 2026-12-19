import { describe, expect, it } from "vitest";
import { today } from "@/tests/freeze-day";
import { dentist, trip } from "@/tests/goals";
import { goalCardMapper } from "./goal-card.mapper";

describe("goalCardMapper.toView", () => {
  it("mostra o guardado, a porcentagem, o prazo e o ritmo necessário", () => {
    expect(goalCardMapper.toView(dentist, today)).toEqual({
      id: dentist.id,
      title: "Dentista",
      dueText: "até dom, 13 dez · faltam 30 dias",
      percentText: "0%",
      ratio: 0,
      isCompleted: false,
      savedText: "R$ 0,00 de R$ 800,00",
      paceText: "R$ 187 por semana",
    });
    expect(goalCardMapper.toView(trip, today).paceText).toBe("R$ 400 por mês");
  });

  it("meta concluída fica a 100%, sem ritmo", () => {
    const done = { ...dentist, savedInCents: 80000, ratio: 1, isCompleted: true, pace: null };

    expect(goalCardMapper.toView(done, today)).toMatchObject({
      percentText: "100%",
      isCompleted: true,
      paceText: null,
    });
  });
});

describe("goalCardMapper.toRequest", () => {
  it("lê o valor em centavos, e o que não é valor vira NaN", () => {
    const centsOf = (amountText: string) =>
      goalCardMapper.toRequest({ transactionId: "tx", amountText }).amountInCents;

    expect(["120,50", "200", "abc", ""].map(centsOf)).toEqual([12050, 20000, NaN, NaN]);
  });
});
