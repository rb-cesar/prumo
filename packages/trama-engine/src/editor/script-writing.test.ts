import { describe, expect, it } from "vitest";
import { FIELDS } from "../model/data.ts";
import { problemOf } from "../model/diagram.ts";
import type { FlowDiagram } from "../model/flow.ts";
import { makeEdge, makeNode } from "../testing/flow-builders.ts";
import { PlainScriptSandbox } from "../testing/plain-script-sandbox.ts";
import { bodyWithFields, rehearseScripts, starterBody } from "./script-writing.ts";

const sandbox = new PlainScriptSandbox();

/** Entrada → script → criar tarefa com valor. */
const diagramWith = (
  body: string,
  input: "task-closed" | "daily" = "task-closed",
): FlowDiagram => ({
  nodes: [
    makeNode("in", input),
    makeNode("js", "script", { body }),
    makeNode("out", "create-task", { hasReceivedMoney: true }),
  ],
  edges: [makeEdge("in", "js"), makeEdge("js", "out")],
});

describe("starterBody", () => {
  it.each(["task-closed", "daily"] as const)(
    "nasce entregando o que o próximo espera, com entrada %s",
    async (input) => {
      const { diagram } = await rehearseScripts(
        diagramWith(starterBody(diagramWith("", input), "js"), input),
        sandbox,
      );

      expect(problemOf(diagram)).toBeNull();
    },
  );

  it("devolve o que recebeu quando nada vem depois", () => {
    const { nodes, edges } = diagramWith("");

    expect(starterBody({ nodes, edges: edges.slice(0, 1) }, "js")).toContain("titulo,\n    valor");
  });
});

describe("bodyWithFields", () => {
  const complete = async (body: string) => {
    const filled = bodyWithFields(body, [FIELDS.amount, FIELDS.direction], ["valor"]);
    return sandbox.run({ argumentNames: ["valor"], body: filled, input: { valor: 5 } });
  };

  it.each([
    ["um return com campos", '  return { titulo: "x" };', { titulo: "x" }],
    ["um return vazio", "  return {};", {}],
    ["nenhum return", "  const a = 1;", {}],
  ])("completa %s", async (_name, body, kept) => {
    expect(await complete(body)).toEqual({
      ok: true,
      output: { ...kept, valor: 5, tipo: "despesa" },
    });
  });
});

describe("rehearseScripts", () => {
  it("guarda o que saiu com o exemplo", async () => {
    const { diagram, errorByNodeId } = await rehearseScripts(
      diagramWith("return { titulo, valor: valor + 1, tipo };"),
      sandbox,
    );

    expect(errorByNodeId).toEqual({});
    expect(diagram.nodes[1]?.settings).toMatchObject({ sampleOutput: { valor: 241 } });
  });

  it("dá a um script o que o anterior devolveu", async () => {
    const chain: FlowDiagram = {
      nodes: [
        makeNode("second", "script", { body: "return { dobro: soma * 2 };" }),
        makeNode("first", "script", { body: "return { soma: valor + 10 };" }),
        makeNode("in", "task-closed"),
      ],
      edges: [makeEdge("in", "first"), makeEdge("first", "second")],
    };

    const { diagram } = await rehearseScripts(chain, sandbox);

    expect(diagram.nodes[0]?.settings).toMatchObject({ sampleOutput: { dobro: 500 } });
  });

  it("conta o erro do script e esquece o exemplo antigo", async () => {
    const { diagram, errorByNodeId } = await rehearseScripts(diagramWith("return total;"), sandbox);

    expect(errorByNodeId.js).toContain("total is not defined");
    expect(diagram.nodes[1]?.settings).toMatchObject({ sampleOutput: null });
  });
});
