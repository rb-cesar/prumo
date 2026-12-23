import { describe, expect, it } from "vitest";
import type { FlowDiagram, FlowNodeOf } from "../model/flow.ts";
import { makeEdge, makeMilestoneTrigger, makeNode, makeNotice } from "../testing/flow-builders.ts";
import { PlainScriptSandbox } from "../testing/plain-script-sandbox.ts";
import { adoptSamples, rehearse } from "./rehearsal.ts";

const flow = (body: string): FlowDiagram => ({
  nodes: [
    makeMilestoneTrigger("in", "closed"),
    makeNode("js", "node", {
      inputs: [{ name: "valor", kind: "number", example: 10 }],
      body,
      outputs: [{ name: "dobro", kind: "number" }],
    }),
    makeNotice("out", "Oi"),
  ],
  edges: [makeEdge("in", "js"), makeEdge("js", "out")],
});

const sandbox = new PlainScriptSandbox();
const sampleOf = (diagram: FlowDiagram) =>
  (diagram.nodes[1] as FlowNodeOf<"node">).settings.sampleOutput;

describe("rehearse", () => {
  it("roda o Node com os exemplos dele e o fluxo inteiro com o que passa", async () => {
    const result = await rehearse(flow("return { dobro: valor * 2 };"), sandbox);

    expect(sampleOf(result.diagram)).toEqual({ dobro: 20 });
    expect(result.steps.map((step) => [step.nodeId, step.output])).toEqual([
      ["in", expect.objectContaining({ valor: 240 })],
      ["js", { dobro: 480 }],
      ["out", { dobro: 480 }],
    ]);
  });

  it("para o teste onde o código devolve null, sem contar como erro", async () => {
    const result = await rehearse(flow("return null;"), sandbox);

    expect(result.errorByNodeId).toEqual({});
    // Parou antes de entregar: o campo fica vazio, sem valor inventado.
    expect(sampleOf(result.diagram)).toEqual({ dobro: null });
    expect(result.steps.map((step) => step.nodeId)).toEqual(["in", "js"]);
  });

  it("diz o que há de errado no que o código entrega", async () => {
    const result = await rehearse(flow("return {};"), sandbox);

    expect(result.errorByNodeId).toEqual({ js: "Falta “dobro” no return." });
    expect(sampleOf(result.diagram)).toBeNull();
  });

  it("não leva o ensaio para um Node que já mudou", async () => {
    const rehearsed = await rehearse(flow("return { dobro: 1 };"), sandbox);
    const changed = flow("return { dobro: 2 };");

    expect(adoptSamples(changed, rehearsed.diagram)).toEqual(changed);
  });
});
