import { describe, expect, it } from "vitest";
import { backlogTask, listedTask, taskBoardOf } from "@/tests/tasks";
import { taskDetailSheetMapper } from "./task-detail-sheet.mapper";

const board = taskBoardOf([]);
const viewOf = (task = listedTask()) => taskDetailSheetMapper.toView(task, board);

describe("taskDetailSheetMapper", () => {
  it("lista prazo, prioridade, onde está e o valor, e marca a atrasada", () => {
    const view = viewOf(
      backlogTask({
        dueDate: "2026-11-11",
        overdueDays: 2,
        money: { amountInCents: 18740, direction: "expense", envelopeId: null },
      }),
    );

    expect(view.rows).toEqual([
      ["Prazo", "qua, 11 nov (atrasada)"],
      ["Prioridade", "Média"],
      ["Onde está", "Backlog"],
      ["Valor", "R$ 187,40 a pagar"],
    ]);
    expect(view.stageOptions.map((option) => option.value)).toEqual(["todo", "done"]);
    expect([view.pullText, view.canMoveToBacklog]).toEqual([
      "Puxar para o ciclo 8 a 14 nov",
      false,
    ]);
  });

  it("no ciclo, permite Fazendo e voltar ao backlog", () => {
    const view = viewOf();

    expect(view.stageOptions.map((option) => option.value)).toEqual(["todo", "doing", "done"]);
    expect([view.pullText, view.canMoveToBacklog]).toEqual([null, true]);
  });

  it("mostra o horário no prazo", () => {
    const view = viewOf(listedTask({ dueDate: "2026-11-14", dueTime: "20:30" }));

    expect(view.rows[0]).toEqual(["Prazo", "Amanhã · 20:30"]);
  });
});
