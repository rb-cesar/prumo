// biome-ignore lint/style/noRestrictedImports: este teste confere que o motor aceita o que a tela monta.
import { rehearse, type ScriptSandbox } from "trama-engine";
import { inspectDiagram } from "trama-engine/editor";
import { describe, expect, it } from "vitest";
import { ACTIONS, entryOf, TRIGGERS } from "./catalog";
import { addStep, orderedSteps, placeAtEnd, stepData } from "./diagram-steps";

const action = (id: string) => ACTIONS.find((entry) => entry.id === id) as (typeof ACTIONS)[number];
const empty = { nodes: [], edges: [] };
/** Roda o código sem isolamento: só o que este teste escreve. */
const sandbox: ScriptSandbox = {
  async run({ argumentNames, body, input }) {
    const output = new Function(`{${argumentNames.join(",")}}`, body)(input);
    return { ok: true, output };
  },
};

describe("o fluxo na tela", () => {
  const manual = addStep(empty, TRIGGERS[0] as (typeof TRIGGERS)[number], placeAtEnd(empty));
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
    const data = stepData(done.diagram, node, entryOf(node));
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
