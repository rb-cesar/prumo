import { describe, expect, it } from "vitest";
import type { FlowDiagram, FlowNodeOf } from "../model/flow.ts";
import { makeEdge, makeNode } from "../testing/flow-builders.ts";
import { PlainScriptSandbox } from "../testing/plain-script-sandbox.ts";
import { connectBlocks, newInputFieldsOf, outputsOfReturn } from "./node-fields.ts";
import { rehearse } from "./rehearsal.ts";

const emptyNode = (id: string, body = "return {};") =>
  makeNode(id, "node", { inputs: [], body, outputs: [], sampleOutput: {} });

const trigger = makeNode("in", "task-trigger");
const diagram: FlowDiagram = {
  nodes: [trigger, emptyNode("a"), emptyNode("b")],
  edges: [],
};

const settingsOf = ({ nodes }: FlowDiagram, id: string) =>
  (nodes.find((node) => node.id === id) as FlowNodeOf<"node">).settings;

function connected(from: FlowDiagram, edges: Array<[string, string]>): FlowDiagram {
  return edges.reduce((current, [a, b]) => {
    const outcome = connectBlocks(current, makeEdge(a, b));
    if (!outcome.ok) throw new Error(outcome.reason);
    return outcome.diagram;
  }, from);
}

describe("connectBlocks", () => {
  it("preenche a entrada de um Node solto quando o fio é ligado", () => {
    const { inputs, outputs, body } = settingsOf(connected(diagram, [["in", "a"]]), "a");

    expect(inputs.map((field) => field.name)).toContain("titulo");
    expect(outputs).toHaveLength(inputs.length);
    expect(body).toContain("titulo,");
  });

  it("preenche também os que vêm depois", () => {
    const filled = connected(diagram, [
      ["a", "b"],
      ["in", "a"],
    ]);

    expect(settingsOf(filled, "b").inputs.map((field) => field.name)).toContain("titulo");
  });

  it("não troca o código que a pessoa escreveu", () => {
    const written = { ...diagram, nodes: [trigger, emptyNode("a", "return null;")] };

    expect(settingsOf(connected(written, [["in", "a"]]), "a").body).toBe("return null;");
  });

  it("não mexe numa entrada que já existe, e diz o que há de novo", () => {
    const mine = makeNode("a", "node", {
      inputs: [{ name: "titulo", kind: "text", example: "x" }],
      body: "return { titulo };",
      outputs: [{ name: "titulo", kind: "text" }],
      sampleOutput: {},
    });
    const filled = connected({ nodes: [trigger, mine], edges: [] }, [["in", "a"]]);

    expect(settingsOf(filled, "a").inputs).toHaveLength(1);
    expect(newInputFieldsOf(filled, "a").map((field) => field.name)).toContain("valor");
    expect(newInputFieldsOf(filled, "a").map((field) => field.name)).not.toContain("titulo");
  });
});

describe("outputsOfReturn", () => {
  it("reconhece os campos e os tipos do return, mantendo o que a pessoa escolheu", () => {
    const outputs = outputsOfReturn([{ name: "quando", kind: "text" }], {
      quando: "2026-12-31",
      total: 2,
      dia: "2026-12-31",
      vazio: null,
    });

    expect(outputs).toEqual([
      { name: "quando", kind: "text" },
      { name: "total", kind: "number" },
      { name: "dia", kind: "date" },
      { name: "vazio", kind: "text" },
    ]);
  });
});

describe("rehearse", () => {
  it("conta o que o código devolveu, mesmo fora do combinado", async () => {
    const node = makeNode("a", "node", {
      inputs: [],
      body: "return { novo: '' };",
      outputs: [{ name: "antigo", kind: "text" }],
      sampleOutput: null,
    });

    const result = await rehearse({ nodes: [node], edges: [] }, new PlainScriptSandbox());

    expect(result.returnedByNodeId).toEqual({ a: { novo: "" } });
    expect(result.errorByNodeId.a).toContain("antigo");
  });
});
