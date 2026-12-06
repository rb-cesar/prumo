import { describe, expect, it } from "vitest";
import { backlogNoteText } from "./backlog-note";

/** Uma quarta-feira; o ciclo dela vai de 29/11 a 5/12. */
const today = "2026-12-02";

const hiddenFromToday = "Vai para o backlog e não aparece em Hoje até você puxá-la para o ciclo.";
const shownByDueDate = "Vai para o backlog, mas aparece em Hoje por causa do prazo.";

function noteOf(placement: "cycle" | "backlog", dueDate: string | null) {
  return backlogNoteText({ placement, dueDate }, today);
}

describe("backlogNoteText", () => {
  it("no ciclo, não há nota", () => {
    expect(noteOf("cycle", "2026-12-03")).toBeNull();
    expect(noteOf("cycle", null)).toBeNull();
  });

  it("no backlog e sem prazo, a tarefa não aparece em Hoje", () => {
    expect(noteOf("backlog", null)).toBe(hiddenFromToday);
  });

  it("no backlog com prazo longe, a tarefa não aparece em Hoje", () => {
    expect(noteOf("backlog", "2026-12-10")).toBe(hiddenFromToday);
    expect(noteOf("backlog", "2027-01-15")).toBe(hiddenFromToday);
  });

  it("no backlog com prazo dentro de 7 dias, aparece em Hoje por causa do prazo", () => {
    expect(noteOf("backlog", "2026-12-09")).toBe(shownByDueDate);
  });

  it("no backlog com prazo vencido, aparece em Hoje por causa do prazo", () => {
    expect(noteOf("backlog", "2026-11-20")).toBe(shownByDueDate);
  });
});
