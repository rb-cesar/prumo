/*
 * O que um Node lê do que vem antes, a saída que o código dele descreve e o exemplo dos Triggers. A
 * leitura fica guardada no Node: só muda quando ele é ligado ou quando a pessoa pede para reler.
 */

import { FIELD_NAME, type FlowData, fits, kindOf } from "../model/data.ts";
import { arrivingFields, type FlowLinkOutcome, link } from "../model/diagram.ts";
import type { FlowDiagram, FlowEdge, FlowNode, FlowNodeOf } from "../model/flow.ts";
import type { NodeInputField, NodeOutputField } from "../node/node.ts";
import { starterSettings } from "./node-writing.ts";
import { replaceBlock } from "./replace-block.ts";

/** A entrada como quem vem antes a entrega agora. */
export function readInputsOf(diagram: FlowDiagram, nodeId: string): NodeInputField[] {
  return starterSettings(arrivingFields(diagram, nodeId)).inputs;
}

/** Se o que chega já não é o que o Node leu, em campos, tipos ou exemplos. */
export function hasNewReading(diagram: FlowDiagram, node: FlowNodeOf<"node">): boolean {
  const shape = (fields: readonly NodeInputField[]) =>
    fields
      .map(({ name, kind, example }) => JSON.stringify([name, kind, example]))
      .sort()
      .join();
  return shape(node.settings.inputs) !== shape(readInputsOf(diagram, node.id));
}

/**
 * Liga dois blocos. Um Node que ainda não tinha lido nada lê o que chega; se ninguém escreveu nele,
 * ganha também o código e a saída, como se tivesse nascido ligado. Nenhum outro Node muda. `shown` é
 * o diagrama com os dados que a tela mostra, de onde a leitura é feita.
 */
export function connectBlocks(
  diagram: FlowDiagram,
  edge: FlowEdge,
  shown: FlowDiagram = diagram,
): FlowLinkOutcome {
  const outcome = link(diagram, edge);
  if (!outcome.ok) return outcome;
  const node = outcome.diagram.nodes.find((candidate) => candidate.id === edge.to);
  if (node?.type !== "node" || node.settings.inputs.length > 0) return outcome;
  const read = starterSettings(arrivingFields({ ...shown, edges: outcome.diagram.edges }, node.id));
  const { name, body, outputs } = node.settings;
  const isBlank = outputs.length === 0 && ["", "return {};"].includes(body.trim());
  const settings = isBlank ? { ...read, name } : { ...node.settings, inputs: read.inputs };
  return { ok: true, diagram: replaceBlock(outcome.diagram, { ...node, settings }) };
}

/**
 * Põe em cada Trigger de tarefa o exemplo que `exampleOf` souber dar. É o diagrama que a tela mostra
 * e testa; nada disso precisa ser guardado. `undefined` deixa o Trigger como está.
 */
export function withTriggerExamples(
  diagram: FlowDiagram,
  exampleOf: (node: FlowNode) => FlowData | null | undefined,
): FlowDiagram {
  return diagram.nodes.reduce((current, node) => {
    const takesExample = ["task-trigger", "milestone-trigger", "sheets-trigger"];
    if (!takesExample.includes(node.type)) return current;
    const example = exampleOf(node);
    if (example === undefined) return current;
    return replaceBlock(current, { ...node, settings: { ...node.settings, example } } as FlowNode);
  }, diagram);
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
