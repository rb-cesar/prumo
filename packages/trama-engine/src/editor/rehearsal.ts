/*
 * O ensaio: roda o código dos Nodes com dados de exemplo, sem gravar nada nem fazer o que as Actions
 * fariam. Diz o que cada Node entrega e, para o teste do fluxo inteiro, o que entrou e saiu de cada um.
 */

import type { BlockResult } from "../kernel/block.ts";
import { blockOf } from "../kernel/registry.ts";
import { type FlowData, fits } from "../model/data.ts";
import { inFlowOrder, linkedNodeIds, sampleInputOf } from "../model/diagram.ts";
import type { FlowDiagram, FlowNode, FlowNodeOf, FlowPort } from "../model/flow.ts";
import { examplesOf, type NodeInputField, shapeOutput } from "../node/node.ts";
import type { ScriptSandbox } from "../ports/script-sandbox.ts";

/** Um passo do teste. */
export type RehearsalStep = {
  nodeId: string;
  input: FlowData;
  /** `null` se o caminho parou aqui; numa Action, o que entrou, porque ela não age no teste. */
  output: FlowData | null;
  /** Por qual saída seguiu: na Condição, o Sim ou o Não. */
  port: FlowPort;
  /** Por que o código falhou com os dados deste teste. */
  error: string | null;
};

export type RehearsedDiagram = {
  diagram: FlowDiagram;
  errorByNodeId: Record<string, string>;
  /** O objeto que o código de cada Node devolveu, mesmo fora do combinado. */
  returnedByNodeId: Record<string, FlowData>;
  steps: RehearsalStep[];
};

type CodeOutcome = { output: FlowData | null; returned: FlowData | null; error: string | null };

async function runCode(
  node: FlowNodeOf<"node">,
  input: FlowData,
  sandbox: ScriptSandbox,
): Promise<CodeOutcome> {
  const { body, inputs, outputs } = node.settings;
  const argumentNames = inputs.map((field) => field.name);
  const outcome = await sandbox.run({ argumentNames, body, input });
  if (!outcome.ok) return { output: null, returned: null, error: outcome.detail };
  const returned = outcome.output;
  if (returned === null) return { output: null, returned, error: null };
  const shaped = shapeOutput(outputs, returned);
  return shaped.ok
    ? { output: shaped.data, returned, error: null }
    : { output: null, returned, error: shaped.detail };
}

const examplesIn = (inputs: readonly NodeInputField[]): FlowData =>
  Object.fromEntries(inputs.map(({ name, example }) => [name, example]));

/** O que o Node receberia do que veio antes: só os campos dele, como no fluxo de verdade. */
function receivedBy(node: FlowNodeOf<"node">, incoming: FlowData): FlowData {
  return Object.fromEntries(
    node.settings.inputs.map(({ name, kind }) => {
      const value = incoming[name] ?? null;
      return [name, value === null || fits(value, kind) ? value : null];
    }),
  );
}

async function sampled(node: FlowNode, sandbox: ScriptSandbox) {
  if (node.type !== "node") return { node, returned: null, error: null };
  const { output, returned, error } = await runCode(
    node,
    examplesIn(node.settings.inputs),
    sandbox,
  );
  // Parar o caminho não é erro: o Node continua valendo, com exemplos do tipo combinado.
  const sampleOutput = error === null ? examplesOf(node.settings.outputs, output ?? {}) : null;
  return { node: { ...node, settings: { ...node.settings, sampleOutput } }, returned, error };
}

/** Os dados que chegam a um bloco no teste; `null` se nenhum caminho chegou. */
function incomingOf(
  diagram: FlowDiagram,
  nodeId: string,
  steps: readonly RehearsalStep[],
): FlowData | null {
  const delivered = diagram.edges
    .filter((edge) => edge.to === nodeId)
    .flatMap((edge) => {
      const step = steps.find((candidate) => candidate.nodeId === edge.from);
      // Depois de uma Condição, só o caminho escolhido recebe.
      return step?.port === edge.port ? (step.output ?? []) : [];
    });
  return delivered.length === 0 ? null : Object.assign({}, ...delivered);
}

/** O que um bloco sem código faz no teste. Uma Action não age: os dados só passam. */
function applied(node: FlowNode, input: FlowData) {
  const block = blockOf(node.type);
  const apply = block.family === "treatment" ? block.apply : undefined;
  const result = (apply as ((settings: unknown, input: FlowData) => BlockResult) | undefined)?.(
    node.settings,
    input,
  );
  if (result === undefined) return { output: input, port: "out" as const, error: null };
  if (result.kind === "continue") return { output: result.output, port: result.port, error: null };
  const detail = result.kind === "fail" ? result.detail : null;
  return { output: null, port: "out" as const, error: `O dado “${detail}” não serve aqui.` };
}

async function walk(diagram: FlowDiagram, sandbox: ScriptSandbox): Promise<RehearsalStep[]> {
  const linkedIds = linkedNodeIds(diagram);
  const steps: RehearsalStep[] = [];
  for (const node of inFlowOrder(diagram)) {
    if (!linkedIds.has(node.id)) continue;
    const block = blockOf(node.type);
    if (block.family === "input") {
      const output = sampleInputOf(diagram, node.id);
      steps.push({ nodeId: node.id, input: {}, output, port: "out", error: null });
      continue;
    }
    const incoming = incomingOf(diagram, node.id, steps);
    if (incoming === null) continue;
    if (node.type !== "node") {
      steps.push({ nodeId: node.id, input: incoming, ...applied(node, incoming) });
      continue;
    }
    const input = receivedBy(node, incoming);
    const { output, error } = await runCode(node, input, sandbox);
    steps.push({ nodeId: node.id, input, port: "out", output, error });
  }
  return steps;
}

export async function rehearse(
  diagram: FlowDiagram,
  sandbox: ScriptSandbox,
): Promise<RehearsedDiagram> {
  const nodes: FlowNode[] = [];
  const errorByNodeId: Record<string, string> = {};
  const returnedByNodeId: Record<string, FlowData> = {};
  for (const node of diagram.nodes) {
    const result = await sampled(node, sandbox);
    if (result.returned !== null) returnedByNodeId[node.id] = result.returned;
    nodes.push(result.node);
    if (result.error !== null) errorByNodeId[node.id] = result.error;
  }
  const rehearsed = { ...diagram, nodes };
  const steps = await walk(rehearsed, sandbox);
  return { diagram: rehearsed, errorByNodeId, returnedByNodeId, steps };
}

/** Passa o resultado de um ensaio para o diagrama de agora, onde o que o produziu não mudou. */
export function adoptSamples(current: FlowDiagram, rehearsed: FlowDiagram): FlowDiagram {
  const nodes = current.nodes.map((node) => {
    const other = rehearsed.nodes.find((candidate) => candidate.id === node.id);
    if (node.type !== "node" || other?.type !== "node") return node;
    const isSame =
      JSON.stringify({ ...node.settings, sampleOutput: null }) ===
      JSON.stringify({ ...other.settings, sampleOutput: null });
    return isSame ? other : node;
  });
  return { ...current, nodes };
}
