/* Lê o diagrama: quem se liga a quem, que dados passam e o que falta. Só funções puras. */

import type { BlockResult, DeliveredField } from "../kernel/block.ts";
import { blockOf, familyOf } from "../kernel/registry.ts";
import {
  type FlowData,
  type FlowField,
  type FlowFieldKind,
  kindOf,
  missingFields,
} from "./data.ts";
import type { FlowDiagram, FlowEdge, FlowNode } from "./flow.ts";

/** Por que o diagrama ainda não pode rodar. */
export type FlowProblemReason =
  | "no-input"
  | "no-output"
  | "loose-block"
  | "missing-text"
  | "missing-choice"
  | "needs-task"
  | "missing-data"
  | "script-incomplete";

/** Um campo esperado que não chega (`arrives` é `null`) ou chega com outro tipo. */
export type FlowFieldMismatch = {
  name: string;
  expected: FlowFieldKind;
  arrives: FlowFieldKind | null;
};

/** O que falta, e em que bloco; `nodeId` é `null` quando o que falta é o próprio bloco. */
export type FlowProblem = {
  reason: FlowProblemReason;
  nodeId: string | null;
  /** Os campos que causam `missing-data` ou `script-incomplete`. */
  fields?: FlowFieldMismatch[];
};

/** Por que uma ligação é recusada. */
export type FlowLinkRefusal = "same-block" | "input-starts-flow" | "flow-would-loop";

export type FlowLinkOutcome =
  | { ok: true; diagram: FlowDiagram }
  | { ok: false; reason: FlowLinkRefusal };

/** O que os blocos seguintes esperam receber de um Node. */
export type FlowDemand = { fields: FlowField[]; nodeIds: string[] };

export function requireNode(diagram: FlowDiagram, nodeId: string): FlowNode {
  const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
  if (node === undefined) throw new Error(`O bloco ${nodeId} não está no diagrama.`);
  return node;
}

const inputsOf = (diagram: FlowDiagram) =>
  diagram.nodes.filter((node) => familyOf(node.type) === "input");

function reachableFrom(diagram: FlowDiagram, startIds: readonly string[]): Set<string> {
  const reachedIds = new Set<string>();
  const queue = [...startIds];
  for (let nodeId = queue.pop(); nodeId !== undefined; nodeId = queue.pop()) {
    if (reachedIds.has(nodeId)) continue;
    reachedIds.add(nodeId);
    for (const edge of diagram.edges) if (edge.from === nodeId) queue.push(edge.to);
  }
  return reachedIds;
}

export const isSameEdge = (first: FlowEdge, second: FlowEdge) =>
  first.from === second.from && first.port === second.port && first.to === second.to;

/** O diagrama com mais uma ligação. Repetir a mesma ligação não muda nada. */
export function link(diagram: FlowDiagram, edge: FlowEdge): FlowLinkOutcome {
  if (edge.from === edge.to) return { ok: false, reason: "same-block" };
  if (familyOf(requireNode(diagram, edge.to).type) === "input") {
    return { ok: false, reason: "input-starts-flow" };
  }
  if (reachableFrom(diagram, [edge.to]).has(edge.from)) {
    return { ok: false, reason: "flow-would-loop" };
  }
  const isRepeated = diagram.edges.some((existing) => isSameEdge(existing, edge));
  return {
    ok: true,
    diagram: isRepeated ? diagram : { ...diagram, edges: [...diagram.edges, edge] },
  };
}

/** Os blocos que alguma entrada alcança. */
export function linkedNodeIds(diagram: FlowDiagram): Set<string> {
  return reachableFrom(
    diagram,
    inputsOf(diagram).map((node) => node.id),
  );
}

/** Os dados de exemplo que chegam a um bloco, juntando tudo o que se liga a ele. */
export function sampleInputOf(diagram: FlowDiagram, nodeId: string): FlowData {
  const block = blockOf(requireNode(diagram, nodeId).type);
  if (block.family === "input") {
    const { settings } = requireNode(diagram, nodeId);
    const own = (block.sampleFrom as ((settings: unknown) => FlowData | null) | undefined)?.(
      settings,
    );
    return own ?? block.sample;
  }
  const previousOutputs = diagram.edges
    .filter((edge) => edge.to === nodeId)
    .map((edge) => sampleOutputOf(diagram, requireNode(diagram, edge.from)));
  return Object.assign({}, ...previousOutputs);
}

/**
 * O exemplo que sai de quem transforma os dados: `null` se ainda não funciona, `undefined` se o bloco
 * só deixa os dados passarem.
 */
function transformedSampleOf(node: FlowNode): FlowData | null | undefined {
  const block = blockOf(node.type);
  if (block.family !== "treatment" || block.sampleOutput === undefined) return undefined;
  return (block.sampleOutput as (settings: unknown) => FlowData | null)(node.settings);
}

/** O que um Node sem código faz com os dados; `undefined` nos outros blocos. */
export function appliedTo(node: FlowNode, input: FlowData): BlockResult | undefined {
  const block = blockOf(node.type);
  if (block.family !== "treatment" || block.apply === undefined) return undefined;
  return (block.apply as (settings: unknown, input: FlowData) => BlockResult)(node.settings, input);
}

/** O que uma Action acrescenta ao que passa por ela. */
function deliveredByAction(node: FlowNode): readonly DeliveredField[] {
  const block = blockOf(node.type);
  if (block.family !== "output" || block.delivers === undefined) return [];
  return (block.delivers as (settings: unknown) => readonly DeliveredField[])(node.settings);
}

/** O exemplo que sai de uma Action: o que entrou e, vazio, o que ela acrescenta. */
export function afterAction(node: FlowNode, input: FlowData): FlowData {
  const added = deliveredByAction(node).map(({ name, example }) => [name, example]);
  return added.length === 0 ? input : { ...input, ...Object.fromEntries(added) };
}

/** Os dados de exemplo que saem de um bloco. */
export function sampleOutputOf(diagram: FlowDiagram, node: FlowNode): FlowData {
  const transformed = transformedSampleOf(node);
  if (transformed !== undefined) return transformed ?? {};
  const input = sampleInputOf(diagram, node.id);
  const block = blockOf(node.type);
  if (block.family === "treatment" && block.keepsSample) return input;
  if (block.family === "output") return afterAction(node, input);
  const result = appliedTo(node, input);
  // Enquanto falta escolher, o exemplo passa como chegou.
  return result?.kind === "continue" ? (result.output ?? input) : input;
}

/** Um campo que chega a um bloco: o nome, o tipo e o exemplo, `null` se vem vazio. */
export type ArrivingField = FlowField & { example: FlowData[string] };

/** O tipo que quem entrega combinou: o Node declara os campos, a tarefa tem os dela. */
function declaredKindOf(node: FlowNode, name: string): FlowFieldKind | undefined {
  if (node.type === "node") {
    return node.settings.outputs.find((field) => field.name === name)?.kind;
  }
  const added = deliveredByAction(node).find((field) => field.name === name);
  if (added !== undefined) return added.kind;
  const block = blockOf(node.type);
  const usual = block.family === "input" ? block.sample[name] : undefined;
  return usual === undefined ? undefined : kindOf(usual);
}

/** Os campos que um bloco entrega. */
function deliveredBy(diagram: FlowDiagram, node: FlowNode): ArrivingField[] {
  if (familyOf(node.type) === "output") {
    const passing = arrivingFields(diagram, node.id);
    const fields = new Map(passing.map((field) => [field.name, field]));
    for (const field of deliveredByAction(node)) fields.set(field.name, field);
    return [...fields.values()];
  }
  // Um Node sem código entrega os mesmos campos que recebe, com os mesmos tipos.
  if (familyOf(node.type) === "treatment" && node.type !== "node") {
    const sample = sampleOutputOf(diagram, node);
    return arrivingFields(diagram, node.id).map((field) => ({
      ...field,
      example: sample[field.name] ?? null,
    }));
  }
  return Object.entries(sampleOutputOf(diagram, node)).map(([name, example]) => ({
    name,
    kind: declaredKindOf(node, name) ?? kindOf(example),
    example,
  }));
}

/** Os campos que chegam a um bloco, na ordem em que quem vem antes os entrega. */
export function arrivingFields(diagram: FlowDiagram, nodeId: string): ArrivingField[] {
  const fields = new Map<string, ArrivingField>();
  for (const edge of diagram.edges) {
    if (edge.to !== nodeId) continue;
    const previous = requireNode(diagram, edge.from);
    for (const field of deliveredBy(diagram, previous)) fields.set(field.name, field);
  }
  return [...fields.values()];
}

/** Os nomes que a função de um Node recebe: os da entrada que ele leu. */
export function argumentNamesOf(diagram: FlowDiagram, nodeId: string): string[] {
  const node = requireNode(diagram, nodeId);
  return node.type === "node" ? node.settings.inputs.map((field) => field.name) : [];
}

export function needsOf(node: FlowNode): readonly FlowField[] {
  const block = blockOf(node.type);
  if (block.family === "input") return [];
  // Os ajustes são do próprio bloco: o tipo do nó garante, mas o TypeScript não liga os dois.
  return (block.needs as (settings: unknown) => readonly FlowField[])(node.settings);
}

/** O que os blocos seguintes esperam. Quem só deixa os dados passarem repassa a exigência. */
export function demandAfter(diagram: FlowDiagram, nodeId: string): FlowDemand {
  const fields = new Map<string, FlowField>();
  const visitedIds = new Set<string>();
  /** O que alguma Action no caminho acrescenta: não precisa vir de antes. */
  const added = new Set<string>();
  const visitAfter = (fromId: string) => {
    for (const edge of diagram.edges) {
      if (edge.from !== fromId || visitedIds.has(edge.to)) continue;
      visitedIds.add(edge.to);
      const node = requireNode(diagram, edge.to);
      for (const field of needsOf(node)) {
        if (!added.has(field.name)) fields.set(field.name, field);
      }
      for (const field of deliveredByAction(node)) added.add(field.name);
      if (transformedSampleOf(node) === undefined) visitAfter(node.id);
    }
  };
  visitAfter(nodeId);
  return { fields: [...fields.values()], nodeIds: [...visitedIds] };
}

/** Do começo para o fim: quem entrega vem antes de quem recebe. */
export function inFlowOrder(diagram: FlowDiagram): FlowNode[] {
  const orderedIds = new Set<string>();
  const place = (nodeId: string) => {
    if (orderedIds.has(nodeId)) return;
    for (const edge of diagram.edges) if (edge.to === nodeId) place(edge.from);
    orderedIds.add(nodeId);
  };
  for (const node of diagram.nodes) place(node.id);
  return [...orderedIds].map((nodeId) => requireNode(diagram, nodeId));
}

/** Se alguma entrada que não traz tarefa (o relógio) chega a este bloco. */
function canStartWithoutTask(diagram: FlowDiagram, nodeId: string): boolean {
  return inputsOf(diagram).some((node) => {
    const block = blockOf(node.type);
    const hasNoTask = block.family === "input" && !block.bringsTask;
    return hasNoTask && reachableFrom(diagram, [node.id]).has(nodeId);
  });
}

/** Se o bloco mexe em dinheiro: um engano não pode virar despesa sem a pessoa ver. */
export function needsMoneyApproval(diagram: FlowDiagram, nodeId: string): boolean {
  const node = requireNode(diagram, nodeId);
  const block = blockOf(node.type);
  if (block.family !== "output") return false;
  return (block.touchesMoney as (settings: unknown) => boolean)(node.settings);
}

/** Se ainda falta escolher ou escrever alguma coisa nos ajustes do próprio bloco. */
export function isIncompleteNode(node: FlowNode): boolean {
  const block = blockOf(node.type);
  const check = block.family === "output" ? block.isMissingText : block.isIncomplete;
  return (check as ((settings: unknown) => boolean) | undefined)?.(node.settings) ?? false;
}

type NodeProblem = Omit<FlowProblem, "nodeId">;

/** `reason` se algum dos campos esperados não está nos dados; `null` se está tudo lá. */
function fieldProblem(
  reason: FlowProblemReason,
  data: FlowData,
  expected: readonly FlowField[],
): NodeProblem | null {
  const fields = missingFields(data, expected).map(({ name, kind }) => {
    const value = data[name] ?? null;
    return { name, expected: kind, arrives: value === null ? null : kindOf(value) };
  });
  return fields.length > 0 ? { reason, fields } : null;
}

function problemOfNode(diagram: FlowDiagram, node: FlowNode): NodeProblem | null {
  if (familyOf(node.type) === "treatment" && isIncompleteNode(node)) {
    return { reason: "missing-text" };
  }
  const output = transformedSampleOf(node);
  if (output === null) return { reason: "script-incomplete" };
  const missingInput = () =>
    fieldProblem("missing-data", sampleInputOf(diagram, node.id), needsOf(node));
  if (output !== undefined) {
    const { fields } = demandAfter(diagram, node.id);
    return missingInput() ?? fieldProblem("script-incomplete", output, fields);
  }
  const block = blockOf(node.type);
  if (block.family === "input" && isIncompleteNode(node)) return { reason: "missing-choice" };
  if (block.family === "output") {
    if (isIncompleteNode(node)) return { reason: "missing-text" };
    const needsTask =
      typeof block.needsTask === "function"
        ? (block.needsTask as (settings: unknown) => boolean)(node.settings)
        : block.needsTask;
    if (needsTask && canStartWithoutTask(diagram, node.id)) return { reason: "needs-task" };
  }
  return missingInput();
}

/** Só o bloco e o que vem antes dele: é o que roda quando se roda até ali. */
export function diagramUpTo(diagram: FlowDiagram, nodeId: string): FlowDiagram {
  const keptIds = new Set<string>();
  const keep = (id: string) => {
    if (keptIds.has(id)) return;
    keptIds.add(id);
    for (const edge of diagram.edges) if (edge.to === id) keep(edge.from);
  };
  keep(nodeId);
  return {
    nodes: diagram.nodes.filter((node) => keptIds.has(node.id)),
    edges: diagram.edges.filter((edge) => keptIds.has(edge.from) && keptIds.has(edge.to)),
  };
}

/**
 * O primeiro motivo por que o diagrama ainda não pode rodar; `null` se está pronto. Rodar até um
 * bloco (`isPartial`) não exige uma Action no caminho.
 */
export function problemOf(diagram: FlowDiagram, { isPartial = false } = {}): FlowProblem | null {
  if (inputsOf(diagram).length === 0) return { reason: "no-input", nodeId: null };
  const linkedIds = linkedNodeIds(diagram);
  const hasLinkedOutput = diagram.nodes.some(
    (node) => familyOf(node.type) === "output" && linkedIds.has(node.id),
  );
  if (!hasLinkedOutput && !isPartial) return { reason: "no-output", nodeId: null };
  for (const node of inFlowOrder(diagram)) {
    const problem: NodeProblem | null = linkedIds.has(node.id)
      ? problemOfNode(diagram, node)
      : { reason: "loose-block" };
    if (problem !== null) return { ...problem, nodeId: node.id };
  }
  return null;
}

/** O caminho do teste: os blocos de cada passo acendem juntos. */
export function rehearsalOf(diagram: FlowDiagram): string[][] {
  const steps: string[][] = [];
  const seenIds = new Set<string>();
  let currentIds = inputsOf(diagram).map((node) => node.id);
  while (currentIds.length > 0) {
    steps.push(currentIds);
    for (const nodeId of currentIds) seenIds.add(nodeId);
    const nextIds = diagram.edges
      .filter((edge) => currentIds.includes(edge.from))
      .map((edge) => edge.to)
      .filter((nodeId) => !seenIds.has(nodeId));
    currentIds = [...new Set(nextIds)];
  }
  return steps;
}
