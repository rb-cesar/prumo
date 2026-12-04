import { describe, expect, it } from "vitest";
import { newTaskSchema } from "../../../schemas/task.schema";
import { TaskDue } from "./task-due";

const today = "2026-11-13";

function dueOf(dueDate: string | null, dueTime: string | null = null) {
  return new TaskDue(
    newTaskSchema.parse({ id: "task-1", title: "Ligar para a dentista", dueDate, dueTime }),
  );
}

describe("TaskDue", () => {
  it("sem prazo, não há o que mostrar", () => {
    expect(dueOf(null).toText(today)).toBeNull();
  });

  it("sem horário, mostra só o dia", () => {
    expect(dueOf("2026-11-14").toText(today)).toBe("Amanhã");
  });

  it.each([
    ["2026-11-13", "Hoje · 20:30"],
    ["2026-11-14", "Amanhã · 20:30"],
    ["2026-11-15", "dom, 15 nov · 20:30"],
  ])("junta o dia e o horário: %s", (dueDate, expected) => {
    expect(dueOf(dueDate, "20:30").toText(today)).toBe(expected);
  });
});
