/* O diagrama como a tela o mostra e muda: passos em ordem, pôr, trocar e tirar. Só funções puras. */

import {
  addBlock,
  type BlockPlace,
  connectBlocks,
  type FlowData,
  type FlowDiagram,
  type FlowEdge,
  type FlowField,
  type FlowNode,
  inspectDiagram,
  replaceBlock,
} from "trama-engine/editor";
import { type CatalogEntry, entryOf } from "./catalog";
import { itemColumns } from "./list-columns";

/** De cima para baixo, como o fluxo anda; o que está solto vai no fim. */
export function orderedSteps(diagram: FlowDiagram): FlowNode[] {
  const order = inspectDiagram(diagram).rehearsal.flat();
  const linked = order.flatMap((id) => diagram.nodes.filter((node) => node.id === id));
  return [...linked, ...diagram.nodes.filter((node) => !order.includes(node.id))];
}

/** O que chega a um passo, pelos nomes; vazio no primeiro. */
export function incomingOf(diagram: FlowDiagram, nodeId: string): FlowField[] {
  return inspectDiagram(diagram).blocks.find((block) => block.node.id === nodeId)?.incoming ?? [];
}

export type StepData = {
  /** A lista que o passo percorre; `null` se age uma vez só. */
  list: string | null;
  /** Os dados que os campos do passo podem usar. */
  fields: FlowField[];
};

const listKeyOf = (entry: CatalogEntry | null) => entry?.listKey ?? null;

export function stepData(
  diagram: FlowDiagram,
  node: FlowNode,
  entry: CatalogEntry | null,
  arrived: FlowData = {},
): StepData {
  const incoming = incomingOf(diagram, node.id);
  const key = listKeyOf(entry);
  const list = key === null ? null : ((node.settings as Record<string, unknown>)[key] ?? null);
  // "Várias linhas" usa a lista inteira: os campos continuam sendo os que chegam.
  if (typeof list !== "string" || entry?.id === "sheets-action:add-rows") {
    return { list: typeof list === "string" ? list : null, fields: incoming };
  }
  return { list, fields: itemColumns(diagram, list, arrived) };
}

/** Os ajustes de um código que acabou de entrar: recebe e devolve o que chega. */
export function codeSettings(list: string | null, fields: FlowField[]) {
  const names = fields.map((field) => field.name);
  return {
    name: "Código",
    list,
    inputs: fields.map(({ name, kind }) => ({ name, kind, example: null })),
    body: names.length === 0 ? "return {};" : `return {\n  ${names.join(",\n  ")},\n};`,
    outputs: fields.map(({ name, kind }) => ({ name, kind })),
    // Já diz o que entrega antes do primeiro teste, para o passo seguinte saber o que chega.
    sampleOutput:
      list === null ? Object.fromEntries(names.map((name) => [name, null])) : { [list]: [] },
  };
}

/** A lista mais recente que chega: é sobre ela que um passo novo age, item por item. */
function arrivingList(fields: FlowField[]): string | null {
  return fields.filter((field) => field.kind === "list").at(-1)?.name ?? null;
}

/** Preenche o campo com o dado de mesmo nome, se ele chega. */
function filled(key: string, name: string): unknown {
  if (key === "target") return { from: "field", name };
  return key === "idField" ? name : { from: "field", name };
}

function starting(diagram: FlowDiagram, node: FlowNode, entry: CatalogEntry) {
  const incoming = incomingOf(diagram, node.id);
  const list = entry.listKey === null ? null : arrivingList(incoming);
  const fields = list === null ? incoming : itemColumns(diagram, list);
  if (node.type === "node") return codeSettings(list, fields);
  const names = new Set(fields.map((field) => field.name));
  const fills = Object.entries(entry.fills)
    .filter(([, name]) => names.has(name))
    .map(([key, name]) => [key, filled(key, name)]);
  return {
    ...(node.settings as Record<string, unknown>),
    ...entry.settings,
    ...Object.fromEntries(fills),
    ...(list === null || entry.listKey === null ? {} : { [entry.listKey]: list }),
  };
}

export function addStep(diagram: FlowDiagram, entry: CatalogEntry, place: BlockPlace) {
  const added = addBlock(diagram, entry.type, place);
  const node = added.diagram.nodes.find((other) => other.id === added.nodeId) as FlowNode;
  const settings = starting(added.diagram, node, entry);
  const changed = { ...node, asksFirst: entry.asksFirst, settings } as FlowNode;
  return { diagram: replaceBlock(added.diagram, changed), nodeId: added.nodeId };
}

/** Onde entra o próximo passo quando a pessoa toca no "+" do fim. */
export function placeAtEnd(diagram: FlowDiagram): BlockPlace {
  const last = orderedSteps(diagram).at(-1);
  if (!last) return { kind: "free", position: { x: 0, y: 0 } };
  return { kind: "after", from: last.id, port: last.type === "condition" ? "yes" : "out" };
}

/** O começo do fluxo. Se já há passos sem começo, ele entra ligado ao primeiro. */
export function addTrigger(diagram: FlowDiagram, entry: CatalogEntry) {
  const [first] = orderedSteps(diagram);
  const position = first ? { x: first.position.x, y: first.position.y - 216 } : { x: 0, y: 0 };
  const added = addStep(diagram, entry, { kind: "free", position });
  if (!first) return added;
  const edge = { from: added.nodeId, port: "out" as const, to: first.id };
  return { ...added, diagram: { ...added.diagram, edges: [...added.diagram.edges, edge] } };
}

export { replaceBlock };

/** O card ligado por um fio passa a agir em cada item da lista que chega, se ainda não dizia como. */
function adapted(diagram: FlowDiagram, nodeId: string): FlowDiagram {
  const node = diagram.nodes.find((other) => other.id === nodeId);
  const entry = node ? entryOf(node) : null;
  if (!node || !entry || entry.listKey === null || node.type === "node") return diagram;
  const settings = node.settings as Record<string, unknown>;
  if (settings[entry.listKey] || arrivingList(incomingOf(diagram, nodeId)) === null) return diagram;
  const filledIn = starting(diagram, node, entry) as Record<string, unknown>;
  // O que a pessoa já preencheu fica.
  const kept = Object.entries(settings).filter(([key, value]) => value && key !== "target");
  const merged = { ...filledIn, ...Object.fromEntries(kept) };
  return replaceBlock(diagram, { ...node, settings: merged } as FlowNode);
}

/** Puxa um fio de um card a outro; o motor recusa o que daria volta. */
export function connectSteps(diagram: FlowDiagram, edge: FlowEdge) {
  const outcome = connectBlocks(diagram, edge);
  return outcome.ok ? { ok: true as const, diagram: adapted(outcome.diagram, edge.to) } : outcome;
}
