/*
 * Um fluxo pedido por texto: quem escreve o plano (a assistente) diz o começo e os passos, com os
 * nomes das coisas; aqui o plano é conferido e vira o diagrama. Ou sai o fluxo inteiro, pronto para
 * ligar, ou o que falta saber. Só funções puras.
 */

import { z } from "zod";
import { registeredBlocks } from "../kernel/registry.ts";
import { arrivingFields, type FlowProblemReason, problemOf } from "../model/diagram.ts";
import type { FlowDiagram, FlowNode, FlowPort } from "../model/flow.ts";
import { addStep } from "./action-steps.ts";
import { actionById, type FlowAction, listActions, whenText } from "./actions.ts";
import { placeAfter } from "./layout.ts";
import { choicesOf, type Directory, readParam, type Settings, visibleParams } from "./params.ts";
import { replaceBlock } from "./replace-block.ts";
import { configure, contextOf, paramsSchema, paramText } from "./written-params.ts";

/** O código é escrito à mão: quem monta por texto não o escolhe. */
const plannable = () => listActions().filter((action) => action.type !== "node");
const idsOf = (actions: readonly FlowAction[]) =>
  actions.map((action) => action.id) as [string, ...string[]];

export const flowPlanSchema = z.object({
  name: z.string().trim().min(1).max(60).describe("Nome curto da automação."),
  trigger: z.object({
    action: z.enum(idsOf(plannable().filter((action) => action.family === "input"))),
    params: paramsSchema,
  }),
  steps: z
    .array(
      z.object({
        action: z.enum(idsOf(plannable().filter((action) => action.family !== "input"))),
        params: paramsSchema,
        branch: z.enum(["sim", "nao"]).optional().describe("Só para os passos depois do Se."),
        each: z.boolean().optional().describe("false para agir uma vez só, não em cada item."),
      }),
    )
    .min(1)
    .max(12),
});

export type FlowPlan = z.input<typeof flowPlanSchema>;

export type PlanLine = {
  title: string;
  detail: string[];
  branch: "sim" | "nao" | null;
};

export type BuiltPlan =
  | { ok: true; diagram: FlowDiagram; lines: PlanLine[] }
  | { ok: false; problems: string[] };

/** Os dados que um começo entrega, para os passos usarem pelo nome. */
function deliveredBy({ type }: FlowAction): string {
  const block = registeredBlocks.find((other) => other.type === type);
  const sample = block?.family === "input" ? block.sample : {};
  return ` Entrega ${Object.keys(sample ?? {})
    .map((name) => `{${name}}`)
    .join(" ")}.`;
}

/** O que a assistente lê para escrever um plano: sai das descrições das ações. */
export function planGuide(): string {
  const lines = plannable().map((action) => {
    const { id, title, purpose, params, family } = action;
    const fields = params.length === 0 ? "" : ` Campos: ${params.map(paramText).join("; ")}.`;
    const delivered = family === "input" ? deliveredBy(action) : "";
    return `- ${id}: ${title}. ${purpose}${fields}${delivered}`;
  });
  return [
    "Ações (* é obrigatório):",
    ...lines,
    "Agenda, planilha, repositório, tarefa e milestone vão pelo nome que a pessoa disse; não precisa procurar antes.",
    "Não escolha agenda, planilha, hora ou outro campo que a pessoa não disse: deixe sem, e o que faltar é perguntado.",
    "Data DD/MM/AAAA, hora HH:MM. {nome} usa um dado de um passo anterior, com o nome exato listado (ex.: {titulo}, {prazo}).",
    "Lembrete (“me lembra de…”) é calendar-action:create, um evento na agenda: nunca uma tarefa nem um aviso.",
    "Depois de uma busca, o passo seguinte age em cada item da lista.",
    "O começo já entrega os dados dele: não busque de novo o que começou o fluxo.",
    // Sem o exemplo, a IA esquece o "se" e cria o fluxo sem a condição.
    'Exemplo de "se": "quando eu concluir Mercado, se o valor passar de 50, crie Anotar gasto" → steps: [{"action":"condition:condition","params":{"field":"valor","comparison":"greater","operand":50}},{"action":"task-action:create","params":{"title":"Anotar gasto"}}].',
  ].join("\n");
}

const PROBLEMS: Record<FlowProblemReason, string> = {
  "no-input": "falta dizer quando começa",
  "no-output": "falta o que fazer",
  "loose-block": "há um passo solto",
  "missing-text": "falta preencher um campo",
  "missing-choice": "falta uma escolha no começo",
  "needs-task": "precisa dizer qual tarefa",
  "missing-data": "usa um dado que não chega ali",
  "script-incomplete": "o código não entrega o que o passo pede",
};

function checkOf(diagram: FlowDiagram): string | null {
  const problem = problemOf(diagram);
  if (problem === null) return null;
  const node = diagram.nodes.find((other) => other.id === problem.nodeId);
  if (!node) return `A automação não fecha: ${PROBLEMS[problem.reason]}.`;
  const title = listActions().find((action) => action.type === node.type)?.title ?? "Um passo";
  const arriving = arrivingFields(diagram, node.id).map((field) => `{${field.name}}`);
  const hint =
    problem.reason === "missing-data" && arriving.length > 0
      ? ` Chegam: ${arriving.join(", ")}.`
      : "";
  return `${title}: ${PROBLEMS[problem.reason]}.${hint}`;
}

/** "Agenda: Trabalho": o que ficou preenchido, do jeito que se lê. */
function detailOf(node: FlowNode, action: FlowAction, directory: Directory): string[] {
  const settings = node.settings as Settings;
  const context = contextOf({ nodes: [node], edges: [] }, node, action, directory);
  const detail = visibleParams(action.params, settings).flatMap((param) => {
    const value = readParam(param, settings);
    if (value === "" || value === "null" || value === "no" || value.length === 0) return [];
    const choices = choicesOf(param, settings, context) ?? [];
    const said = [value]
      .flat()
      .map((one) => choices.find((choice) => choice.value === one)?.label ?? one);
    return [`${param.label}: ${said.join(", ")}`];
  });
  const list = action.listKey === null ? null : settings[action.listKey];
  return typeof list === "string" ? [...detail, `Em cada item de ${list}`] : detail;
}

export function buildPlan(plan: FlowPlan, directory: Directory): BuiltPlan {
  const problems: string[] = [];
  const lines: PlanLine[] = [];
  let diagram: FlowDiagram = { nodes: [], edges: [] };
  /** Por onde o próximo passo de cada ramo continua. */
  const ends: Partial<Record<"sim" | "nao" | "tronco", { from: string; port: FlowPort }>> = {};
  let condition: string | null = null;

  const put = (
    step: FlowPlan["trigger"] & { each?: boolean | undefined },
    branch: "sim" | "nao" | null,
  ) => {
    const action = actionById(step.action) as FlowAction;
    const end =
      branch === null
        ? ends.tronco
        : (ends[branch] ?? {
            from: condition as string,
            port: branch === "sim" ? ("yes" as const) : ("no" as const),
          });
    const from = diagram.nodes.find((node) => node.id === end?.from);
    const taken = diagram.nodes.map((node) => node.position);
    const position = placeAfter(taken, from?.position ?? null, end?.port ?? "out");
    const added = addStep(
      diagram,
      action,
      end ? { kind: "after", ...end, position } : { kind: "free", position },
    );
    const posted = added.diagram.nodes.find((node) => node.id === added.nodeId) as FlowNode;
    const configured = configure(added.diagram, posted, action, step, directory);
    diagram = replaceBlock(added.diagram, configured.node);
    problems.push(...configured.problems);

    ends[branch ?? "tronco"] = { from: added.nodeId, port: "out" };
    if (action.type === "condition") condition = added.nodeId;
    const title = action.family === "input" ? whenText(configured.node) : action.title;
    // Quando o título já diz tudo, não se repete embaixo.
    const detail = action.summarize ? [] : detailOf(configured.node, action, directory);
    lines.push({ title, detail, branch });
  };

  put(plan.trigger, null);
  for (const step of plan.steps) {
    const isCondition = step.action.startsWith("condition:");
    if (isCondition && condition !== null) {
      problems.push("Um Se dentro de outro só dá para montar à mão, no diagrama.");
      break;
    }
    put(step, condition === null ? null : (step.branch ?? "sim"));
  }

  const check = problems.length === 0 ? checkOf(diagram) : null;
  if (check !== null) problems.push(check);
  return problems.length === 0 ? { ok: true, diagram, lines } : { ok: false, problems };
}
