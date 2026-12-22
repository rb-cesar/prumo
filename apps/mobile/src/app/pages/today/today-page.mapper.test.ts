import { describe, expect, it } from "vitest";
import { financesOf } from "@/tests/finances";
import { backlogTask, listedTask, taskBoardOf } from "@/tests/tasks";
import { type TodayData, todayPageMapper } from "./today-page.mapper";

const bill = listedTask({
  id: "bill",
  dueDate: "2026-11-11",
  overdueDays: 2,
  priority: "high",
  money: { amountInCents: 18740, direction: "expense", envelopeId: null },
});
const salary = backlogTask({
  id: "salary",
  title: "Salário",
  dueDate: "2026-11-14",
  dueTime: "09:00",
  money: { amountInCents: 620000, direction: "income", envelopeId: null },
});
const plain = backlogTask({ id: "plain", title: "Dentista", dueDate: "2026-11-15" });

const board = taskBoardOf([bill, salary, plain], {
  agenda: {
    focusTaskIds: ["bill"],
    upcomingTaskIds: ["salary", "plain"],
    amountDueSoonInCents: 11990,
  },
});

const viewOf = (data: Partial<TodayData> = {}) =>
  todayPageMapper.toView({
    board,
    finances: financesOf({ accountBalanceInCents: 350000, savedInCents: 60000 }),
    goalFocus: { status: "no-goals" },
    isReviewed: false,
    ...data,
  });

describe("todayPageMapper", () => {
  it("escreve o dia e os números", () => {
    expect(viewOf()).toMatchObject({
      dateText: "13 de novembro",
      hero: { allowanceText: "R$ 158,33" },
      stats: { accountBalanceText: "R$ 3.500", dueSoonText: "R$ 120", savedText: "R$ 600" },
    });
  });

  it("sem saldo inicial, não inventa saldo em conta", () => {
    const { stats } = viewOf({ finances: financesOf({ needsOpeningBalance: true }) });

    expect(stats.accountBalanceText).toBe("—");
  });

  it("para hoje: prazo, prioridade e valor", () => {
    expect(viewOf().focusRows).toEqual([
      {
        id: "bill",
        title: "Pagar conta de luz",
        stage: "todo",
        chips: [
          { text: "Atrasada 2 dias", tone: "neg" },
          { text: "Alta", tone: "near" },
        ],
        money: { amountText: "R$ 187,40", label: "a pagar", direction: "expense" },
      },
    ]);
  });

  it("próximos 7 dias: o dia e o valor, com + nas entradas", () => {
    expect(viewOf().upcomingRows).toEqual([
      {
        id: "salary",
        title: "Salário",
        dayText: "Amanhã · 09:00",
        amountText: "+R$ 6.200,00",
        direction: "income",
      },
      {
        id: "plain",
        title: "Dentista",
        dayText: "dom, 15 nov",
        amountText: null,
        direction: null,
      },
    ]);
  });

  it("monta o cartão do ciclo e o resumo da revisão", () => {
    const view = viewOf({ isReviewed: true });

    expect(view.cycle).toMatchObject({ cycleLabel: "8 a 14 nov", isReviewed: true });
    expect(view.reviewSummary).toEqual({
      cycleLabel: "8 a 14 nov",
      doneText: "0 de 0",
      spendingText: "R$ 0 de R$ 665",
      savedText: "R$ 600",
    });
  });
});
