import { describe, expect, it } from "vitest";
import { arrivingFields } from "../model/diagram.ts";
import type { FlowDiagram, FlowNodeOf } from "../model/flow.ts";
import { makeEdge, makeNode } from "../testing/flow-builders.ts";
import { PlainScriptSandbox } from "../testing/plain-script-sandbox.ts";
import {
  connectBlocks,
  hasNewReading,
  outputsOfReturn,
  readInputsOf,
  withTriggerExamples,
} from "./node-fields.ts";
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

  it("não muda nenhum outro Node além do que foi ligado", () => {
    const filled = connected(diagram, [
      ["a", "b"],
      ["in", "a"],
    ]);

    expect(settingsOf(filled, "b").inputs).toEqual([]);
  });

  it("não troca o código que a pessoa escreveu", () => {
    const written = { ...diagram, nodes: [trigger, emptyNode("a", "return null;")] };

    expect(settingsOf(connected(written, [["in", "a"]]), "a").body).toBe("return null;");
  });

  it("não mexe numa entrada já lida, e avisa que o que chega é outro", () => {
    const mine = makeNode("a", "node", {
      inputs: [{ name: "antigo", kind: "text", example: "x" }],
      body: "return { antigo };",
      outputs: [{ name: "antigo", kind: "text" }],
      sampleOutput: {},
    }) as FlowNodeOf<"node">;
    const filled = connected({ nodes: [trigger, mine], edges: [] }, [["in", "a"]]);

    expect(settingsOf(filled, "a")).toEqual(mine.settings);
    expect(hasNewReading(filled, mine)).toBe(true);
    expect(readInputsOf(filled, "a").map((field) => field.name)).toContain("valor");
  });
});

describe("withTriggerExamples", () => {
  it("faz a leitura sair dos dados da tarefa, com o que está vazio vazio", () => {
    const shown = withTriggerExamples(diagram, () => ({ titulo: "Aluguel", prazo: null }));
    const outcome = connectBlocks(diagram, makeEdge("in", "a"), shown);
    if (!outcome.ok) throw new Error(outcome.reason);

    expect(settingsOf(outcome.diagram, "a").inputs).toEqual([
      { name: "titulo", kind: "text", example: "Aluguel" },
      { name: "prazo", kind: "date", example: null },
    ]);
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
  it("não inventa valor num Node: o que não veio no teste fica vazio", async () => {
    const stops = makeNode("a", "node", {
      inputs: [],
      body: "return null;",
      outputs: [
        { name: "texto", kind: "text" },
        { name: "numero", kind: "number" },
        { name: "dia", kind: "date" },
      ],
      sampleOutput: null,
    });
    const next = emptyNode("b");
    const { diagram: rehearsed } = await rehearse(
      { nodes: [stops, next], edges: [makeEdge("a", "b")] },
      new PlainScriptSandbox(),
    );

    const empty = { texto: null, numero: null, dia: null };
    expect(arrivingFields(rehearsed, "b").map(({ name, example }) => [name, example])).toEqual(
      Object.entries(empty),
    );
    expect(arrivingFields(rehearsed, "b").map((field) => field.kind)).toEqual([
      "text",
      "number",
      "date",
    ]);
  });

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
