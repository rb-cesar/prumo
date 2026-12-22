import { describe, expect, it } from "vitest";
import { today } from "@/tests/freeze-day";
import { backlogTask, listedTask } from "@/tests/tasks";
import { payableRowMapper } from "./payable-row.mapper";

const money = { amountInCents: 18740, direction: "expense", envelopeId: null } as const;

describe("payableRowMapper (BR-F10)", () => {
  it("mostra o prazo e o valor, na ordem recebida", () => {
    const tasks = [
      listedTask({ id: "soon", dueDate: "2026-11-15", dueTime: "18:00", money }),
      backlogTask({ id: "no-date", money }),
    ];

    const rows = payableRowMapper.toViews(tasks, today);

    expect(rows.map((row) => [row.id, row.dayText, row.amountText])).toEqual([
      ["soon", "dom, 15 nov · 18:00", "R$ 187,40"],
      ["no-date", "Sem prazo", "R$ 187,40"],
    ]);
  });

  it("deixa de fora a feita e a sem valor", () => {
    const tasks = [listedTask({ stage: "done", doneDate: today, money }), listedTask()];

    expect(payableRowMapper.toViews(tasks, today)).toEqual([]);
  });
});
