/*
 * Uma ação feita na hora num serviço de fora, sem automação: o que se pediu vira um bloco, é conferido
 * como o passo de um plano e roda uma vez.
 */

import { z } from "zod";
import type { BlockResult, BlockRun } from "../kernel/block.ts";
import { blockOf, registeredBlocks } from "../kernel/registry.ts";
import type { FlowData } from "../model/data.ts";
import { isIncompleteNode } from "../model/diagram.ts";
import type { FlowNode } from "../model/flow.ts";
import type { FlowStepFailure } from "../model/run.ts";
import type { FlowTools } from "../ports/flow-tools.ts";
import { addStep } from "./action-steps.ts";
import { actionById, type FlowAction, listActions } from "./actions.ts";
import type { Directory } from "./params.ts";
import { configure, valueSchema } from "./written-params.ts";

/** O que uma ação de fora usa para agir. */
export type ServiceTools = Pick<
  FlowTools,
  "now" | "timeZone" | "calendar" | "github" | "files" | "email"
>;

/** O resultado vai para quem pediu: lista e texto têm um teto. */
const MOST_ITEMS = 20;
const MOST_TEXT = 4000;

export function directActions(): readonly FlowAction[] {
  const outside = new Set(
    registeredBlocks.flatMap((block) =>
      block.family === "output" && "isOutside" in block ? [block.type as string] : [],
    ),
  );
  return listActions().filter((action) => outside.has(action.type));
}

export const directActionSchema = z.object({
  action: z.enum(directActions().map((action) => action.id) as [string, ...string[]]),
  // Sem o objeto aninhado do plano: o formato vai em toda mensagem.
  params: z.record(z.string(), valueSchema).default({}),
});
export type DirectAction = z.input<typeof directActionSchema>;

export const isDeletion = (actionId: string) => actionById(actionId)?.deletes === true;

/** Curto de propósito: vai em toda mensagem. */
export function directGuide(): string {
  const lines = directActions().map(({ id, title, params }) => {
    const fields = params.map(({ name, required, options, kind }) => {
      const values = options ? `=${Object.keys(options).filter(Boolean).join("|")}` : "";
      return `${name}${required ? "*" : ""}${kind === "flag" ? "=sim|não" : values}`;
    });
    return `${id} ${title}(${fields.join(", ")})`;
  });
  return [
    "Ações (* obrigatório):",
    ...lines,
    "calendar é a agenda, spreadsheet a planilha, repository o repositório: mande sempre que a pessoa disser o nome.",
    // Sem o exemplo, a IA busca eventos sem dizer a agenda.
    'Ex.: "o que tenho na agenda Casa?" → {"action":"calendar-action:list","params":{"calendar":"Casa","days":7}}',
    'Ex.: "veja meus e-mails" → {"action":"gmail-action:search","params":{}}, que lista a caixa de entrada.',
    "Data DD/MM/AAAA, hora HH:MM.",
    "event, file, row, issue e email são o `evento`, `arquivo_id`, `linha`, `numero` e `email` que uma busca devolve: busque antes. Nunca peça um id à pessoa.",
  ].join("\n");
}

type Built = { ok: true; node: FlowNode } | { ok: false; problems: string[] };

export function buildAction(request: DirectAction, directory: Directory): Built {
  const action = actionById(request.action) as FlowAction;
  const place = { kind: "free" as const, position: { x: 0, y: 0 } };
  const added = addStep({ nodes: [], edges: [] }, action, place);
  const posted = added.diagram.nodes.find((node) => node.id === added.nodeId) as FlowNode;
  const step = { params: request.params };
  const { node, problems } = configure(added.diagram, posted, action, step, directory);
  if (problems.length === 0 && isIncompleteNode(node)) {
    problems.push(`${action.title}: falta preencher um campo.`);
  }
  return problems.length === 0 ? { ok: true, node } : { ok: false, problems };
}

export type ActionOutcome =
  | { ok: true; data: FlowData }
  | { ok: false; reason: FlowStepFailure; detail: string | null };

const capped = (data: FlowData): FlowData =>
  Object.fromEntries(
    Object.entries(data).map(([name, value]) => {
      if (Array.isArray(value)) return [name, value.slice(0, MOST_ITEMS)];
      return [name, typeof value === "string" ? value.slice(0, MOST_TEXT) : value];
    }),
  );

/** `stepId` é sempre o mesmo para o mesmo pedido: repetir não cria duas vezes. */
export async function runAction(
  node: FlowNode,
  tools: ServiceTools,
  stepId: string,
): Promise<ActionOutcome> {
  const block = blockOf(node.type);
  if (block.family !== "output") return { ok: false, reason: "unexpected", detail: null };
  const run = block.run as (context: BlockRun<unknown>) => Promise<BlockResult>;
  const result = await run({
    settings: node.settings,
    input: {},
    stepId,
    taskId: null,
    isResuming: false,
    argumentNames: [],
    // Um bloco de fora só usa as portas dos serviços.
    tools: tools as FlowTools,
  });
  if (result.kind === "fail") return { ok: false, reason: result.reason, detail: result.detail };
  const data = result.kind === "continue" ? (result.output ?? {}) : {};
  return { ok: true, data: capped(data) };
}
