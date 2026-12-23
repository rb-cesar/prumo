/* Os campos de um Node: os que chegam do Node anterior e os que o código devolve. Só funções puras. */

import { FIELD_NAME, type FlowData, fits, kindOf } from "../model/data.ts";
import { type FlowLinkOutcome, inFlowOrder, link, sampleInputOf } from "../model/diagram.ts";
import type { FlowDiagram, FlowEdge, FlowNodeOf } from "../model/flow.ts";
import type { NodeInputField, NodeOutputField } from "../node/node.ts";
import { starterSettings } from "./node-writing.ts";
import { replaceBlock } from "./replace-block.ts";

type Settings = FlowNodeOf<"node">["settings"];

/** O código como um Node nasce quando nada chega a ele. */
const isUntouched = (body: string) => body.trim() === "" || body.trim() === "return {};";

/** O que chega a um Node e ainda não está na entrada dele. */
export function newInputFieldsOf(diagram: FlowDiagram, nodeId: string): NodeInputField[] {
  const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
  if (node?.type !== "node") return [];
  const names = new Set(node.settings.inputs.map((field) => field.name));
  const arriving = starterSettings(sampleInputOf(diagram, nodeId)).inputs;
  return arriving.filter((field) => !names.has(field.name));
}

/**
 * Acrescenta à entrada o que chega, sem apagar nem renomear nada. Um Node em que ninguém mexeu também
 * ganha o código e a saída, como se tivesse nascido ligado.
 */
export function withIncomingFields(diagram: FlowDiagram, node: FlowNodeOf<"node">): Settings {
  const { settings } = node;
  const added = newInputFieldsOf(diagram, node.id);
  if (added.length === 0) return settings;
  const inputs = [...settings.inputs, ...added];
  if (settings.inputs.length > 0 || settings.outputs.length > 0 || !isUntouched(settings.body)) {
    return { ...settings, inputs };
  }
  return { ...starterSettings(sampleInputOf(diagram, node.id)), name: settings.name };
}

/** Preenche, do começo para o fim, os Nodes que ainda não têm entrada nenhuma. */
function fillEmptyNodes(diagram: FlowDiagram): FlowDiagram {
  let filled = diagram;
  for (const { id } of inFlowOrder(diagram)) {
    const node = filled.nodes.find((candidate) => candidate.id === id);
    if (node?.type !== "node" || node.settings.inputs.length > 0) continue;
    const settings = withIncomingFields(filled, node);
    if (settings === node.settings) continue;
    filled = replaceBlock(filled, { ...node, settings });
  }
  return filled;
}

/** Liga dois blocos, e quem estava sem entrada passa a ter a do que chega. */
export function connectBlocks(diagram: FlowDiagram, edge: FlowEdge): FlowLinkOutcome {
  const outcome = link(diagram, edge);
  return outcome.ok ? { ok: true, diagram: fillEmptyNodes(outcome.diagram) } : outcome;
}

/**
 * A saída que o `return` descreve. Um campo que já existia mantém o tipo escolhido, se o valor ainda
 * couber nele.
 */
export function outputsOfReturn(
  outputs: readonly NodeOutputField[],
  returned: FlowData,
): NodeOutputField[] {
  return Object.entries(returned)
    .filter(([name]) => FIELD_NAME.test(name))
    .map(([name, value]) => {
      const previous = outputs.find((field) => field.name === name);
      const isKept =
        previous !== undefined &&
        (value === null ||
          fits(value, previous.kind) ||
          (previous.kind === "text" && typeof value === "string"));
      return { name, kind: isKept ? previous.kind : kindOf(value) };
    });
}
