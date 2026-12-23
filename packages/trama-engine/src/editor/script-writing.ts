/* Ajuda a escrever o script: o texto inicial, o retorno que falta e o resultado com o exemplo. */

import { type FlowData, type FlowField, missingFields } from "../model/data.ts";
import { argumentNamesOf, demandAfter, inFlowOrder, sampleInputOf } from "../model/diagram.ts";
import type { FlowDiagram } from "../model/flow.ts";
import type { ScriptSandbox } from "../ports/script-sandbox.ts";

const EXAMPLE_BY_FIELD: Record<string, string> = {
  titulo: '"Sem título"',
  valor: "0",
  tipo: '"despesa"',
  prazo: '"2026-12-31"',
  prioridade: '"alta"',
};

/** O campo como entra no `return`: o argumento de mesmo nome, ou um valor de exemplo. */
const returnedField = (name: string, argumentNames: readonly string[]) =>
  argumentNames.includes(name) ? name : `${name}: ${EXAMPLE_BY_FIELD[name] ?? "null"}`;

function returnText(names: readonly string[]): string {
  return names.length === 0 ? "  return {};" : `  return {\n    ${names.join(",\n    ")}\n  };`;
}

/** O corpo com que um script nasce: já entrega o que o próximo espera, ou o que recebeu. */
export function starterBody(diagram: FlowDiagram, nodeId: string): string {
  const argumentNames = argumentNamesOf(diagram, nodeId);
  const { fields } = demandAfter(diagram, nodeId);
  if (fields.length === 0) return `  // Entrega o que recebeu\n${returnText(argumentNames)}`;
  const names = fields.map((field) => returnedField(field.name, argumentNames));
  return `  // Entrega o que o próximo bloco espera\n${returnText(names)}`;
}

/** O corpo com os campos que faltam postos no último `return { … }`; sem um, ele é criado. */
export function bodyWithFields(
  body: string,
  fields: readonly FlowField[],
  argumentNames: readonly string[],
): string {
  const names = fields.map((field) => returnedField(field.name, argumentNames));
  if (names.length === 0) return body;
  const opening = "return {";
  const index = body.lastIndexOf(opening);
  if (index === -1) return `${body.trimEnd()}\n${returnText(names)}`;
  const before = body.slice(0, index + opening.length);
  const after = body.slice(index + opening.length);
  const isEmptyReturn = /^\s*\}/.test(after);
  const rest = isEmptyReturn
    ? `\n  ${after.trimStart()}`
    : `,${after.replace(/^ (?=\S)/, "\n    ")}`;
  return `${before}\n    ${names.join(",\n    ")}${rest}`;
}

/** Os campos que os próximos blocos esperam e que não saíram com o exemplo. */
export function undeliveredFields(diagram: FlowDiagram, nodeId: string, output: FlowData) {
  return missingFields(output, demandAfter(diagram, nodeId).fields);
}

export type RehearsedDiagram = {
  diagram: FlowDiagram;
  /** O que cada script disse ao falhar, pelo id do bloco. */
  errorByNodeId: Record<string, string>;
};

/** Roda os scripts com os dados de exemplo, do começo para o fim, e guarda o que saiu de cada um. */
export async function rehearseScripts(
  diagram: FlowDiagram,
  scripts: ScriptSandbox,
): Promise<RehearsedDiagram> {
  let current = diagram;
  const errorByNodeId: Record<string, string> = {};
  for (const { id, type } of inFlowOrder(diagram)) {
    const node = current.nodes.find((candidate) => candidate.id === id);
    if (type !== "script" || node?.type !== "script") continue;
    const outcome = await scripts.run({
      argumentNames: argumentNamesOf(current, id),
      body: node.settings.body,
      input: sampleInputOf(current, id),
    });
    if (!outcome.ok) errorByNodeId[id] = outcome.detail;
    const settings = { ...node.settings, sampleOutput: outcome.ok ? outcome.output : null };
    const nodes = current.nodes.map((other) => (other.id === id ? { ...node, settings } : other));
    current = { ...current, nodes };
  }
  return { diagram: current, errorByNodeId };
}

/**
 * Traz para `current` o que os scripts devolveram no ensaio de `rehearsed`. Um script que mudou
 * enquanto o ensaio rodava fica como está: o próximo ensaio cuida dele.
 */
export function adoptSamples(current: FlowDiagram, rehearsed: FlowDiagram): FlowDiagram {
  const nodes = current.nodes.map((node) => {
    const other = rehearsed.nodes.find((candidate) => candidate.id === node.id);
    if (node.type !== "script" || other?.type !== "script") return node;
    const hasSameBody = node.settings.body === other.settings.body;
    return hasSameBody ? { ...node, settings: other.settings } : node;
  });
  return { ...current, nodes };
}
