import { describe, expect, it } from "vitest";
import { backlogNoteText } from "./backlog-note";

describe("backlogNoteText", () => {
  it("no ciclo, não há nota", () => {
    expect(backlogNoteText({ placement: "cycle", isDueSoon: true })).toBeNull();
    expect(backlogNoteText({ placement: "cycle", isDueSoon: false })).toBeNull();
  });

  it("no backlog e sem prazo próximo, a tarefa não aparece em Hoje", () => {
    expect(backlogNoteText({ placement: "backlog", isDueSoon: false })).toBe(
      "Vai para o backlog e não aparece em Hoje até você puxá-la para o ciclo.",
    );
  });

  it("no backlog com prazo próximo, aparece em Hoje por causa do prazo", () => {
    expect(backlogNoteText({ placement: "backlog", isDueSoon: true })).toBe(
      "Vai para o backlog, mas aparece em Hoje por causa do prazo.",
    );
  });
});
