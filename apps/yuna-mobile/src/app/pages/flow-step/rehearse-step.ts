/*
 * O teste de um passo. No código, antes: ele passa a receber o que chega, com um exemplo de verdade,
 * e a entregar o que o `return` descreve.
 */

import {
  adoptSamples,
  type FlowDiagram,
  type FlowNode,
  outputsOfReturn,
  type RehearsedDiagram,
} from "trama-engine/editor";
import { entryOf } from "@/app/shared/flows/catalog";
import { replaceBlock, stepData } from "@/app/shared/flows/diagram-steps";
import type { Outcome } from "@/helpers/handle-error";
import { itemsOf } from "./flow-step.mapper";

export type Rehearse = (diagram: FlowDiagram) => Promise<Outcome<RehearsedDiagram, string>>;

type Tested =
  | { ok: true; diagram: FlowDiagram; node: FlowNode; result: RehearsedDiagram }
  | { ok: false; reason: string };

const nodeOf = (diagram: FlowDiagram, nodeId: string) =>
  diagram.nodes.find((node) => node.id === nodeId) as FlowNode;

/** O código recebendo os campos que chegam agora, com o primeiro item como exemplo. */
function withInputs(diagram: FlowDiagram, nodeId: string, result: RehearsedDiagram): FlowDiagram {
  const node = nodeOf(diagram, nodeId);
  if (node.type !== "node") return diagram;
  const arrived = result.steps.find((step) => step.nodeId === nodeId)?.input ?? {};
  const { list, fields } = stepData(diagram, node, entryOf(node), arrived);
  const sample = itemsOf(arrived, list)[0] ?? {};
  const inputs = fields.map(({ name, kind }) => ({
    name,
    kind,
    example: (sample[name] ?? null) as never,
  }));
  return replaceBlock(diagram, { ...node, settings: { ...node.settings, inputs } });
}

function withOutputs(diagram: FlowDiagram, nodeId: string, result: RehearsedDiagram): FlowDiagram {
  const node = nodeOf(diagram, nodeId);
  const returned = result.returnedByNodeId[nodeId];
  if (node.type !== "node" || !returned) return diagram;
  const outputs = outputsOfReturn(node.settings.outputs, returned);
  return replaceBlock(diagram, { ...node, settings: { ...node.settings, outputs } });
}

export async function rehearseStep(
  rehearse: Rehearse,
  diagram: FlowDiagram,
  nodeId: string,
): Promise<Tested> {
  let current = diagram;
  const prepare = nodeOf(diagram, nodeId).type === "node" ? [withInputs, withOutputs] : [];
  let outcome = await rehearse(current);
  for (const change of prepare) {
    if (!outcome.ok) break;
    current = change(current, nodeId, outcome.data);
    outcome = await rehearse(current);
  }
  if (!outcome.ok) return outcome;
  const result = outcome.data;
  const adopted = adoptSamples(current, result.diagram);
  return { ok: true, diagram: adopted, node: nodeOf(adopted, nodeId), result };
}
