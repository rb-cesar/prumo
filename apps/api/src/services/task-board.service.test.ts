import { describe, expect, it } from "vitest";
import { task } from "../tests/tasks.ts";
import { AgendaService } from "./agenda.service.ts";
import { CycleService } from "./cycle.service.ts";
import { CycleTallyService } from "./cycle-tally.service.ts";
import { TaskBoardService } from "./task-board.service.ts";

const today = "2026-11-13";
const board = new TaskBoardService(
  new CycleService(),
  new CycleTallyService(),
  new AgendaService(),
);

describe("TaskBoardService", () => {
  it("ordena por prazo e, no empate, por prioridade; sem prazo por último (BR-T05)", () => {
    const tasks = [
      task({ title: "sem prazo", priority: "high" }),
      task({ title: "baixa", dueDate: "2026-11-20", priority: "low" }),
      task({ title: "alta", dueDate: "2026-11-20", priority: "high" }),
      task({ title: "antes", dueDate: "2026-11-01" }),
    ];
    expect(board.boardOf(tasks, today).tasks.map(({ title }) => title)).toEqual([
      "antes",
      "alta",
      "baixa",
      "sem prazo",
    ]);
  });

  it("separa o que é de hoje do que vence em 7 dias, sem as feitas", () => {
    const late = task({ dueDate: "2026-11-10" });
    const doing = task({ stage: "doing", cycleStart: "2026-11-08" });
    const soon = task({
      dueDate: "2026-11-20",
      money: { amountInCents: 500, direction: "expense", envelopeId: null },
    });
    const far = task({ dueDate: "2026-11-21" });
    const done = task({ stage: "done", doneDate: today, dueDate: "2026-11-10" });
    const { agenda, tasks } = board.boardOf([late, doing, soon, far, done], today);
    expect(agenda).toEqual({
      focusTaskIds: [late.id, doing.id],
      upcomingTaskIds: [soon.id],
      amountDueSoonInCents: 500,
    });
    expect(tasks.find(({ id }) => id === late.id)?.overdueDays).toBe(3);
    expect(tasks.find(({ id }) => id === done.id)?.overdueDays).toBeNull();
  });

  it("conta o andamento do ciclo de hoje e escreve o ciclo que vira o mês", () => {
    const tasks = [
      task({ cycleStart: "2026-11-29" }),
      task({ cycleStart: "2026-11-29", stage: "done", doneDate: "2026-11-30" }),
      task(),
    ];
    expect(board.boardOf(tasks, "2026-12-01").cycle).toEqual({
      start: "2026-11-29",
      end: "2026-12-05",
      label: "29 nov a 5 dez",
      plannedCount: 2,
      doneCount: 1,
      doneRatio: 0.5,
      daysLeft: 4,
    });
  });
});
