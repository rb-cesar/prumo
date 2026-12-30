/*
 * O ensaio: roda o código dos Nodes com dados de exemplo, sem gravar nada nem fazer o que as Actions
 * fariam. Diz o que cada Node entrega e, para o teste do fluxo inteiro, o que entrou e saiu de cada um.
 */

import type { BlockResult, BlockRun } from "../kernel/block.ts";
import { blockOf } from "../kernel/registry.ts";
import { type FlowData, fits } from "../model/data.ts";
import {
  afterAction,
  appliedTo,
  inFlowOrder,
  isIncompleteNode,
  linkedNodeIds,
  sampleInputOf,
} from "../model/diagram.ts";
import type { FlowDiagram, FlowNode, FlowNodeOf, FlowPort } from "../model/flow.ts";
import { examplesOf, type NodeInputField, runNodeCode } from "../node/node.ts";
import type { FlowTools } from "../ports/flow-tools.ts";
import type { ScriptSandbox } from "../ports/script-sandbox.ts";

/** Um passo do teste. */
export type RehearsalStep = {
  nodeId: string;
  input: FlowData;
  /** `null` se o caminho parou aqui; numa Action, que não age no teste, o resultado vem vazio. */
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

async function runCode(node: FlowNodeOf<"node">, input: FlowData, sandbox: ScriptSandbox) {
  const outcome = await runNodeCode(node.settings, input, sandbox);
  return outcome.ok
    ? { output: outcome.output, returned: outcome.returned, error: null }
    : { output: null, returned: outcome.returned, error: outcome.detail };
}

const examplesIn = (inputs: readonly NodeInputField[]): FlowData =>
  Object.fromEntries(inputs.map(({ name, example }) => [name, example]));

/** O que o Node receberia do que veio antes: só os campos dele, como no fluxo de verdade. */
function receivedBy(node: FlowNodeOf<"node">, incoming: FlowData): FlowData {
  const { list = null } = node.settings;
  if (list !== null) return { [list]: incoming[list] ?? null };
  return Object.fromEntries(
    node.settings.inputs.map(({ name, kind }) => {
      const value = incoming[name] ?? null;
      return [name, value === null || fits(value, kind) ? value : null];
    }),
  );
}

async function sampled(node: FlowNode, sandbox: ScriptSandbox) {
  if (node.type !== "node") return { node, returned: null, error: null };
  const { inputs, outputs, list = null } = node.settings;
  const example = examplesIn(inputs);
  const incoming: FlowData = list === null ? example : { [list]: [example] as FlowData[string] };
  const { output, returned, error } = await runCode(node, incoming, sandbox);
  // Parar o caminho não é erro: o Node continua valendo, com exemplos do tipo combinado.
  const sampleOutput =
    error !== null ? null : list === null ? examplesOf(outputs, output ?? {}) : (output ?? {});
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
  const result = appliedTo(node, input);
  if (result === undefined) {
    return { output: afterAction(node, input), port: "out" as const, error: null };
  }
  if (result.kind === "continue") return { output: result.output, port: result.port, error: null };
  const detail = result.kind === "fail" ? result.detail : null;
  return { output: null, port: "out" as const, error: detail ?? "Os dados não servem aqui." };
}

/** O resultado de uma Action que só lê, feita de verdade; `null` para as que mudam alguma coisa. */
async function read(node: FlowNode, input: FlowData, tools: FlowTools | null) {
  const block = blockOf(node.type);
  if (tools === null || block.family !== "output" || block.reads === undefined) return null;
  if (!(block.reads as (settings: unknown) => boolean)(node.settings)) return null;
  if (isIncompleteNode(node)) return null;
  const run = block.run as (context: BlockRun<unknown>) => Promise<BlockResult>;
  const result = await run({
    settings: node.settings,
    input,
    stepId: `rehearsal:${node.id}`,
    taskId: null,
    isResuming: false,
    argumentNames: [],
    tools,
  });
  if (result.kind === "continue") return { output: result.output, port: result.port, error: null };
  const detail = result.kind === "fail" ? (result.detail ?? result.reason) : null;
  return { output: null, port: "out" as const, error: detail };
}

async function walk(
  diagram: FlowDiagram,
  sandbox: ScriptSandbox,
  tools: FlowTools | null,
): Promise<RehearsalStep[]> {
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
      const outcome = (await read(node, incoming, tools)) ?? applied(node, incoming);
      steps.push({ nodeId: node.id, input: incoming, ...outcome });
      continue;
    }
    const input = receivedBy(node, incoming);
    const { output, error } = await runCode(node, input, sandbox);
    steps.push({ nodeId: node.id, input, port: "out", output, error });
  }
  return steps;
}

/**
 * Com `tools`, as Actions que só leem rodam de verdade, para o teste mostrar os dados da pessoa. As que
 * mudam alguma coisa nunca rodam.
 */
export async function rehearse(
  diagram: FlowDiagram,
  sandbox: ScriptSandbox,
  tools: FlowTools | null = null,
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
  const steps = await walk(rehearsed, sandbox, tools);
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
