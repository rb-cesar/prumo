import { describe, expect, it } from "vitest";
import { rehearse } from "../editor/rehearsal.ts";
import { TramaEngine } from "../kernel/trama-engine.ts";
import { arrivingFields, problemOf } from "../model/diagram.ts";
import type { FlowDiagram } from "../model/flow.ts";
import type { FlowTools } from "../ports/flow-tools.ts";
import {
  makeEdge,
  makeFlow,
  makeMilestoneTrigger,
  makeNode,
  makeNotice,
} from "../testing/flow-builders.ts";
import { MemoryRunStore } from "../testing/memory-run-store.ts";

const moreThan = (value: number) =>
  makeNode("se", "condition", {
    field: "valor",
    kind: "number",
    comparison: "greater",
    operand: { from: "fixed", value },
  });

const branching = (threshold: number): FlowDiagram => ({
  nodes: [
    makeMilestoneTrigger("in", "closed"),
    moreThan(threshold),
    makeNotice("caro", "Caro"),
    makeNotice("barato", "Barato"),
  ],
  edges: [makeEdge("in", "se"), makeEdge("se", "caro", "yes"), makeEdge("se", "barato", "no")],
});

async function noticesFor(amount: number | null) {
  const sent: string[] = [];
  const flow = makeFlow(branching(100).nodes, branching(100).edges);
  const engine = new TramaEngine({
    flows: { listActive: async () => [flow] },
    runs: new MemoryRunStore(),
    tools: {
      now: () => new Date(2026, 11, 22, 10),
      notices: {
        send: async ({ text }: { text: string }) => {
          sent.push(text);
          return true;
        },
      },
    } as unknown as FlowTools,
  });
  const data = { titulo: "Tinta", valor: amount };
  const task = { id: "t1", milestoneId: "quarto", data };
  await engine.receive({ kind: "task", change: "closed", key: "1", task });
  await engine.advance();
  return sent;
}

describe("Condição", () => {
  it("segue só pelo caminho escolhido", async () => {
    expect(await noticesFor(240)).toEqual(["Caro"]);
    expect(await noticesFor(30)).toEqual(["Barato"]);
    // Sem valor não é "maior que": vai pelo Não.
    expect(await noticesFor(null)).toEqual(["Barato"]);
  });

  it("no teste, o outro caminho fica de fora", async () => {
    const sandbox = { run: async () => ({ ok: true as const, output: null }) };
    const { steps } = await rehearse(branching(100), sandbox);
    expect(steps.map((step) => step.nodeId)).toEqual(["in", "se", expect.any(String)]);
    expect(steps[1]?.port).toBe(steps[2]?.nodeId === "caro" ? "yes" : "no");
  });

  it("deixa os dados passarem com os mesmos tipos", () => {
    const diagram = branching(100);
    expect(arrivingFields(diagram, "caro")).toEqual(arrivingFields(diagram, "se"));
    expect(problemOf(diagram)).toBeNull();
  });

  it("não liga o fluxo enquanto falta escolher", () => {
    const diagram = branching(100);
    const empty = { ...diagram, nodes: [...diagram.nodes] };
    empty.nodes[1] = makeNode("se", "condition");
    expect(problemOf(empty)).toEqual({ reason: "missing-text", nodeId: "se" });
  });
});
