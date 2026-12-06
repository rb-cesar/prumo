import { describe, expect, it } from "vitest";
import { newTaskSchema } from "../../schemas/task.schema";
import { taskDueText } from "./task-due";

const today = "2026-11-13";

function textOf(dueDate: string | null, dueTime: string | null = null) {
  return taskDueText(
    newTaskSchema.parse({ id: "task-1", title: "Ligar para a dentista", dueDate, dueTime }),
    today,
  );
}

describe("taskDueText", () => {
  it("sem prazo, não há o que mostrar", () => {
    expect(textOf(null)).toBeNull();
  });

  it("sem horário, mostra só o dia", () => {
    expect(textOf("2026-11-14")).toBe("Amanhã");
  });

  it.each([
    ["2026-11-13", "Hoje · 20:30"],
    ["2026-11-14", "Amanhã · 20:30"],
    ["2026-11-15", "dom, 15 nov · 20:30"],
  ])("junta o dia e o horário: %s", (dueDate, expected) => {
    expect(textOf(dueDate, "20:30")).toBe(expected);
  });
});
