import { describe, expect, it } from "vitest";
import type { BlockRun } from "../../../kernel/block.ts";
import { type SheetsActionSettings, sheetsAction } from "./sheets.action.ts";

const contextWith = <Settings>(settings: Settings, calls: unknown[]) => {
  const write = async (call: unknown) => {
    calls.push(call);
    return { name: "Gastos", link: "https://docs.google.com/x" };
  };
  return {
    settings,
    input: { titulo: "=HYPERLINK()", valor: 240.5 },
    stepId: "passo",
    tools: {
      files: { createSpreadsheet: write, addRow: write, addRows: write, createTextFile: write },
    },
  } as unknown as BlockRun<Settings>;
};

describe("Google Planilhas", () => {
  it("põe a linha com o número como número e o resto como texto", async () => {
    const calls: unknown[] = [];
    const settings: SheetsActionSettings = {
      operation: "add-row",
      name: null,
      spreadsheet: { id: "abc", name: "Gastos" },
      columns: [
        { from: "field", name: "titulo" },
        { from: "template", parts: [{ field: "valor", kind: "number" }] },
        null,
      ],
      list: null,
    };

    await sheetsAction.run(contextWith(settings, calls));

    expect(calls).toEqual([
      { id: "passo", spreadsheetId: "abc", cells: ["=HYPERLINK()", 240.5, ""] },
    ]);
  });

  const addRows: SheetsActionSettings = {
    operation: "add-rows",
    name: null,
    spreadsheet: { id: "abc", name: "Gastos" },
    columns: [null],
    list: "linhas",
  };

  const run = (linhas: unknown, calls: unknown[]) =>
    sheetsAction.run({ ...contextWith(addRows, calls), input: { linhas } as never });

  it("manda a lista inteira num pedido só, com a data como se lê", async () => {
    const calls: unknown[] = [];
    await run([{ Dia: "2026-12-23", Valor: 80, Pago: true, Obs: null }], calls);

    expect(calls).toEqual([
      {
        id: "passo",
        spreadsheetId: "abc",
        rows: [{ Dia: "23/12/2026", Valor: 80, Pago: true, Obs: "" }],
      },
    ]);
  });

  it("lista vazia não escreve, e lista misturada é recusada", async () => {
    const calls: unknown[] = [];
    expect(await run([], calls)).toMatchObject({ output: { linhas_adicionadas: 0 } });
    expect(await run([{ a: 1 }, [2]], calls)).toMatchObject({ kind: "fail" });
    expect(calls).toEqual([]);
  });
});
