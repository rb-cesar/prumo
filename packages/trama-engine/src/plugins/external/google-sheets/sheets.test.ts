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
    tools: { files: { createSpreadsheet: write, addRow: write, createTextFile: write } },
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
    };

    await sheetsAction.run(contextWith(settings, calls));

    expect(calls).toEqual([
      { id: "passo", spreadsheetId: "abc", cells: ["=HYPERLINK()", 240.5, ""] },
    ]);
  });
});
