import { describe, expect, it } from "vitest";
import { TramaEngine } from "../../../kernel/trama-engine.ts";
import type { FlowTools } from "../../../ports/flow-tools.ts";
import { makeEdge, makeFlow, makeNode } from "../../../testing/flow-builders.ts";
import { MemoryRunStore } from "../../../testing/memory-run-store.ts";

const trigger = makeNode("in", "sheets-trigger", {
  spreadsheet: { id: "abc", name: "Gastos" },
  time: "08:00",
});
const notice = makeNode("out", "notice-action", { message: { from: "field", name: "hora" } });

async function runAt(hour: number, readRows: () => unknown) {
  const runs = new MemoryRunStore();
  const flow = makeFlow([trigger, notice], [makeEdge("in", "out")]);
  const engine = new TramaEngine({
    flows: { listActive: async () => [flow] },
    runs,
    tools: {
      now: () => new Date(2026, 11, 22, hour),
      files: { readRows: async () => readRows() },
      notices: { send: async () => true },
    } as unknown as FlowTools,
  });
  const started = await engine.receive({ kind: "tick", now: new Date(2026, 11, 22, hour) });
  await engine.advance();
  return { started, step: await runs.findStep(`flow:in:2026-12-22/in`) };
}

describe("Trigger das Planilhas", () => {
  it("na hora marcada, o primeiro passo traz as linhas", async () => {
    const { started, step } = await runAt(9, () => ({ rows: [{ Nome: "Luz" }] }));

    expect(started).toBe(1);
    expect(step?.output).toEqual({ data: "2026-12-22", hora: "08:00", linhas: [{ Nome: "Luz" }] });
    expect((await runAt(7, () => ({ rows: [] }))).started).toBe(0);
  });

  it("falha no passo quando a planilha não dá para ler", async () => {
    const { step } = await runAt(9, () => "spreadsheet-not-found");

    expect(step).toMatchObject({ status: "failed", failure: "spreadsheet-not-found" });
  });
});
