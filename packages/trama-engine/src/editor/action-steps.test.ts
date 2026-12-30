import { describe, expect, it } from "vitest";
import { rehearse, type ScriptSandbox } from "../index.ts";
import { addStep, orderedSteps, placeAtEnd, stepData } from "./action-steps.ts";
import { actionById, actionOf, type FlowAction } from "./actions.ts";
import { inspectDiagram } from "./diagram-inspection.ts";

const action = (id: string) => actionById(id) as FlowAction;
const empty = { nodes: [], edges: [] };
/** Roda o código sem isolamento: só o que este teste escreve. */
const sandbox: ScriptSandbox = {
  async run({ argumentNames, body, input }) {
    const output = new Function(`{${argumentNames.join(",")}}`, body)(input);
    return { ok: true, output };
  },
};

describe("o fluxo na tela", () => {
  const manual = addStep(empty, action("manual-trigger:start"), placeAtEnd(empty));
  const search = addStep(manual.diagram, action("task-action:list"), placeAtEnd(manual.diagram));

  it("põe os passos em ordem", () => {
    expect(orderedSteps(search.diagram).map((node) => node.id)).toEqual(["n1", "n2"]);
    expect(search.diagram.edges).toHaveLength(1);
  });

  it("depois de uma busca, o passo age em cada item e já vem preenchido", () => {
    const done = addStep(
      search.diagram,
      action("task-action:complete"),
      placeAtEnd(search.diagram),
    );
    const node = orderedSteps(done.diagram)[2];
    if (!node) throw new Error("sem passo");

    expect(node.settings).toMatchObject({ list: "tarefas", target: { from: "field", name: "id" } });
    expect(node.asksFirst).toBe(true);
    const data = stepData(done.diagram, node, actionOf(node));
    expect(data.fields.map((field) => field.name)).toContain("titulo");
  });

  it("o código entra devolvendo o que chega", () => {
    const code = addStep(search.diagram, action("node:code"), placeAtEnd(search.diagram));
    const node = orderedSteps(code.diagram)[2];
    expect(node?.settings).toMatchObject({ list: "tarefas" });
  });

  it("um fluxo que busca, trata e cria por item fica pronto para ligar", async () => {
    const code = addStep(search.diagram, action("node:code"), placeAtEnd(search.diagram));
    const created = addStep(code.diagram, action("task-action:create"), placeAtEnd(code.diagram));
    const nodes = created.diagram.nodes.map((node) =>
      node.type === "task-action" && node.settings.operation === "create"
        ? { ...node, settings: { ...node.settings, title: { from: "field", name: "titulo" } } }
        : node,
    );
    const tested = await rehearse({ ...created.diagram, nodes: nodes as never }, sandbox);

    expect(inspectDiagram(tested.diagram).problem).toBeNull();
  });
});
