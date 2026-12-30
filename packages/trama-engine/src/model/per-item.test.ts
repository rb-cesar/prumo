import { describe, expect, it } from "vitest";
import { removeStep } from "../editor/diagram-editing.ts";
import { inspectDiagram } from "../editor/diagram-inspection.ts";
import { finished } from "../kernel/block.ts";
import { runNodeCode } from "../node/node.ts";
import { makeEdge, makeFlow, makeNode, makeNotice } from "../testing/flow-builders.ts";
import { PlainScriptSandbox } from "../testing/plain-script-sandbox.ts";
import { perItem } from "./per-item.ts";

const run = { input: { itens: [{ a: 1 }, { a: 2 }] }, stepId: "s" };

describe("para cada item", () => {
  it("age uma vez por item, com um id para cada um", async () => {
    const seen: string[] = [];
    const result = await perItem(run, "itens", async (item) => {
      seen.push(`${item.stepId}:${JSON.stringify(item.input)}`);
      return finished(item.input);
    });
    expect(seen).toEqual(['s:0:{"a":1}', 's:1:{"a":2}']);
    expect(result).toEqual(finished(run.input));
  });

  it("o código do Node trata item por item e tira o que devolve null", async () => {
    const settings = {
      name: "Código",
      list: "itens",
      inputs: [{ name: "a", kind: "number" as const, example: 1 }],
      outputs: [{ name: "b", kind: "number" as const }],
      body: "return a > 1 ? { b: a * 10 } : null;",
      sampleOutput: null,
    };
    const outcome = await runNodeCode(settings, run.input, new PlainScriptSandbox());
    expect(outcome).toMatchObject({ ok: true, output: { itens: [{ b: 20 }] } });
  });
});

describe("tirar um passo do meio", () => {
  it("liga o de antes ao de depois", () => {
    const flow = makeFlow(
      [makeNode("n1", "manual-trigger", {}), makeNotice("n2", "a"), makeNotice("n3", "b")],
      [makeEdge("n1", "n2"), makeEdge("n2", "n3")],
    );
    const diagram = removeStep(flow.diagram, "n2");
    expect(diagram.edges).toEqual([makeEdge("n1", "n3")]);
    expect(inspectDiagram(diagram).blocks).toHaveLength(2);
  });
});
