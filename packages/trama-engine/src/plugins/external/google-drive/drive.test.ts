import { describe, expect, it } from "vitest";
import type { BlockRun } from "../../../kernel/block.ts";
import { driveAction } from "./drive.action.ts";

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

describe("Google Drive", () => {
  it("cria o arquivo de texto com uma linha por campo e põe o .txt", async () => {
    const calls: unknown[] = [];
    const settings = {
      name: { from: "fixed" as const, value: "Nota" },
      lines: [
        { from: "field" as const, name: "titulo" },
        null,
        { from: "template" as const, parts: [{ field: "valor", kind: "number" as const }] },
      ],
    };

    await driveAction.run(contextWith(settings, calls));

    expect(calls).toEqual([{ id: "passo", name: "Nota.txt", content: "=HYPERLINK()\n\n240,5" }]);
  });
});
