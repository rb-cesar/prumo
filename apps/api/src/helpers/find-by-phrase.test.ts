import { describe, expect, it } from "vitest";
import { findByPhrase, findByTarget, lookupModeOf, type Searchable } from "./find-by-phrase.ts";

const today = "2026-12-22"; // terça

const task = (id: string, title: string, dueDate: string | null = null, isClosed = false) =>
  ({ type: "task", id, title, dueDate, isClosed, amountInCents: null }) satisfies Searchable;

const items: Searchable[] = [
  task("dentist", "Ligar para o dentista", "2026-12-25"),
  task("internet", "Pagar a internet", "2026-12-25"),
  task("gym", "Pagar a academia", "2026-12-30"),
  task("old", "Pagar a água", "2026-12-20"),
];

const idsFor = (phrase: string, mode: "find" | "edit" | "delete" = "find") =>
  findByPhrase(items, phrase, mode, today).map(({ id }) => id);

describe("findByPhrase", () => {
  it("acha pelo nome, sem acento e ignorando o pedido", () => {
    expect(idsFor("apaga a tarefa da academia", "delete")).toEqual(["gym"]);
    expect(idsFor("agua", "edit")).toEqual(["old"]);
  });

  it("acha pelo dia e pelas atrasadas", () => {
    expect(idsFor("o que tenho para sexta?")).toEqual(["dentist", "internet"]);
    expect(idsFor("atrasadas")).toEqual(["old"]);
  });

  it("o dia novo de uma edição não filtra a busca", () => {
    expect(idsFor("muda o dentista para quinta", "edit")).toEqual(["dentist"]);
  });

  it("sem nome nenhum, excluir não propõe nada", () => {
    expect(idsFor("apaga tudo", "delete")).toEqual([]);
  });
});

const nothingSaid = { type: null, name: "", date: null, status: null, amountInCents: null };

describe("findByTarget", () => {
  const byTarget = (said: object, mode: "find" | "edit" | "delete" = "delete") =>
    findByTarget(items, { ...nothingSaid, ...said }, mode, today).map(({ id }) => id);

  it("acha pelo nome e pelo dia que a IA tirou da frase", () => {
    expect(byTarget({ name: "dentista" })).toEqual(["dentist"]);
    expect(byTarget({ date: "2026-12-25" })).toEqual(["dentist", "internet"]);
  });

  it("sem nada que identifique, não oferece nada para mudar ou apagar", () => {
    expect(byTarget({})).toEqual([]);
    expect(byTarget({ status: "open" }, "edit")).toEqual([]);
  });

  it("não troca por outra quando o nome não existe", () => {
    expect(byTarget({ name: "faxina" })).toEqual([]);
    expect(byTarget({ type: "milestone", name: "dentista" })).toEqual([]);
  });
});

describe("lookupModeOf", () => {
  it("o verbo que dá a ordem diz o que fazer", () => {
    expect(lookupModeOf("apaga a academia")).toBe("delete");
    expect(lookupModeOf("Por favor, adia o dentista para sexta")).toBe("edit");
    expect(lookupModeOf("quais estão atrasadas?")).toBe("find");
  });

  it("sem ordem no começo, é para criar", () => {
    expect(lookupModeOf("preciso apagar as luzes")).toBeNull();
    expect(lookupModeOf("apagar o quadro amanhã")).toBeNull();
    expect(lookupModeOf("paguei 45 no mercado")).toBeNull();
  });
});
