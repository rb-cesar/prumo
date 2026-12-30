/*
 * Um fluxo pedido por texto: quem escreve o plano (a assistente) diz o começo e os passos, com os
 * nomes das coisas; aqui o plano é conferido e vira o diagrama. Ou sai o fluxo inteiro, pronto para
 * ligar, ou o que falta saber. Só funções puras.
 */

import { z } from "zod";
import type { ParamDescription } from "../kernel/description.ts";
import { registeredBlocks } from "../kernel/registry.ts";
import { arrivingFields, type FlowProblemReason, problemOf } from "../model/diagram.ts";
import type { FlowDiagram, FlowNode, FlowPort } from "../model/flow.ts";
import { addStep, stepData } from "./action-steps.ts";
import { actionById, type FlowAction, listActions, whenText } from "./actions.ts";
import { placeAfter } from "./layout.ts";
import {
  type Choice,
  choicesOf,
  type Directory,
  type ParamContext,
  readParam,
  type Settings,
  visibleParams,
  writeParam,
} from "./params.ts";
import { replaceBlock } from "./replace-block.ts";

/** O código é escrito à mão: quem monta por texto não o escolhe. */
const plannable = () => listActions().filter((action) => action.type !== "node");
const idsOf = (actions: readonly FlowAction[]) =>
  actions.map((action) => action.id) as [string, ...string[]];

const valueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);
/** Aceita também o objeto aninhado (`filter: { money }`), que a IA às vezes escreve. */
const paramsSchema = z
  .record(z.string(), z.union([valueSchema, z.record(z.string(), valueSchema)]))
  .default({});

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

/** O que só cada tipo de campo precisa dizer a quem escreve. */
const HINTS: Partial<Record<ParamDescription["kind"], string>> = {
  comparison: ": equals|differs|contains|greater|less|empty",
  weekdays: ": lista com domingo|segunda|terça|quarta|quinta|sexta|sábado",
  flag: ": sim|não",
};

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
  const paramText = ({ name, label, required, options, kind }: ParamDescription) => {
    const values = options ? `: ${Object.keys(options).filter(Boolean).join("|")}` : "";
    return `${name}${required ? "*" : ""} (${label}${values}${HINTS[kind] ?? ""})`;
  };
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
    "Depois de uma busca, o passo seguinte age em cada item da lista.",
    "O começo já entrega os dados dele: não busque de novo o que começou o fluxo.",
    // Sem o exemplo, a IA esquece o "se" e cria o fluxo sem a condição.
    'Exemplo de "se": "quando eu concluir Mercado, se o valor passar de 50, crie Anotar gasto" → steps: [{"action":"condition:condition","params":{"field":"valor","comparison":"greater","operand":50}},{"action":"task-action:create","params":{"title":"Anotar gasto"}}].',
  ].join("\n");
}

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/-feira\b/g, "")
    .trim();

/** A opção que a pessoa quis dizer: o valor, o nome, ou o único nome que contém o que ela disse. */
function chosen(written: string, choices: readonly Choice[]): string | null {
  const wanted = plain(written);
  const exact = choices.find(({ value, label }) => value === written || plain(label) === wanted);
  if (exact) return exact.value;
  const close = choices.filter(({ label }) => wanted !== "" && plain(label).includes(wanted));
  return close.length === 1 ? (close[0] as Choice).value : null;
}

const FORMATS: Partial<Record<ParamDescription["kind"], [RegExp, string]>> = {
  date: [/^\d{2}\/\d{2}\/\d{4}$/, "uma data como 25/01/2027"],
  time: [/^\d{2}:\d{2}$/, "uma hora como 09:00"],
  clock: [/^\d{2}:\d{2}$/, "uma hora como 18:00"],
  number: [/^-?\d+(,\d+)?$/, "um número"],
};

const ONLY_DATA = /^\{.+\}$/;

type Raw = string | number | boolean | string[];
type Filled = { settings: Settings } | { problem: string };

const BOOLEANS: Record<string, string> = { true: "yes", false: "no" };

function writtenFrom(raw: Raw, param: ParamDescription): string | string[] {
  if (Array.isArray(raw)) return raw;
  if (param.kind === "flag") return BOOLEANS[String(raw)] ?? String(raw);
  if (param.kind === "rows" || param.kind === "weekdays") return String(raw).split(/\s*[\n;]\s*/);
  if (param.kind === "number" && typeof raw === "number") return String(raw).replace(".", ",");
  // {{titulo}} é o mesmo que {titulo}.
  return String(raw).replace(/\{\{([^{}]+)\}\}/g, "{$1}");
}

/** Um campo do plano nos ajustes, ou por que não serve. */
function fill(
  param: ParamDescription,
  raw: Raw,
  settings: Settings,
  context: ParamContext,
): Filled {
  const written = writtenFrom(raw, param);
  const unknown = [written]
    .flat()
    .flatMap((text) => Array.from(text.matchAll(/\{([^{}]+)\}/g), ([, name = ""]) => name))
    .find((name) => !(name in context.kinds));
  if (unknown !== undefined) {
    const arriving = Object.keys(context.kinds).map((name) => `{${name}}`);
    const there = arriving.length === 0 ? "Ali não chega dado." : `Chegam: ${arriving.join(", ")}.`;
    return { problem: `${param.label}: não chega o dado {${unknown}}. ${there}` };
  }
  const choices = choicesOf(param, settings, context);
  const refused = (value: string): Filled => {
    const options = (choices ?? []).map(({ label }) => label).slice(0, 12);
    const there = options.length === 0 ? "Não há nenhuma opção." : `Há: ${options.join(", ")}.`;
    return { problem: `${param.label}: não achei "${value}". ${there}` };
  };

  if (choices !== null) {
    const values = [written].flat().map((value) => ({
      value,
      found: ONLY_DATA.test(value) ? value : chosen(value, choices),
    }));
    const missed = values.find(({ found }) => found === null);
    if (missed) return refused(missed.value);
    const found = values.map(({ found }) => found as string);
    const next = Array.isArray(written) ? found : (found[0] as string);
    return { settings: writeParam(param, settings, next, context) };
  }

  const format = FORMATS[param.kind];
  const changed = writeParam(param, settings, written, context);
  const result = readParam(param, changed);
  if (format && typeof result === "string" && !ONLY_DATA.test(result) && !format[0].test(result)) {
    return { problem: `${param.label}: "${String(written)}" não é ${format[1]}.` };
  }
  return { settings: changed };
}

function contextOf(
  diagram: FlowDiagram,
  node: FlowNode,
  action: FlowAction,
  directory: Directory,
): ParamContext {
  const { fields } = stepData(diagram, node, action);
  return { ...directory, kinds: Object.fromEntries(fields.map((f) => [f.name, f.kind])) };
}

type PlannedStep = FlowPlan["trigger"] & { each?: boolean | undefined };

/** `{ filter: { money } }` é o mesmo que `filter.money`. */
function flat(params: FlowPlan["trigger"]["params"] = {}): Record<string, Raw> {
  return Object.fromEntries(
    Object.entries(params).flatMap(([name, value]) =>
      typeof value === "object" && !Array.isArray(value)
        ? Object.entries(value).map(([inner, raw]) => [`${name}.${inner}`, raw] as const)
        : [[name, value] as const],
    ),
  );
}

/** Os campos do plano no bloco recém-posto; o que ficou faltando vira pergunta. */
function configure(
  diagram: FlowDiagram,
  node: FlowNode,
  action: FlowAction,
  step: PlannedStep,
  directory: Directory,
): { node: FlowNode; problems: string[] } {
  const given = flat(step.params);
  let settings = node.settings as Settings;
  if (step.each === false && action.listKey !== null) {
    settings = { ...settings, [action.listKey]: null };
  }
  const context = contextOf(diagram, { ...node, settings } as FlowNode, action, directory);
  const problems = Object.keys(given)
    .filter((name) => !action.params.some((param) => param.name === name))
    .map((name) => `${action.title} não tem o campo "${name}".`);

  for (const param of action.params) {
    const raw = given[param.name];
    if (visibleParams([param], settings).length === 0) continue;
    if (raw !== undefined && raw !== "") {
      const filled = fill(param, raw, settings, context);
      // Recusado já diz o motivo: não se pede de novo como se faltasse.
      if ("problem" in filled) {
        problems.push(filled.problem);
        continue;
      }
      settings = filled.settings;
    }
    const value = readParam(param, settings);
    if (param.required && (value === "" || value === "null" || value.length === 0)) {
      problems.push(`${action.title}: falta ${param.label.toLowerCase()}.`);
    }
  }
  return { node: { ...node, settings } as FlowNode, problems };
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

  const put = (step: PlannedStep, branch: "sim" | "nao" | null) => {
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
