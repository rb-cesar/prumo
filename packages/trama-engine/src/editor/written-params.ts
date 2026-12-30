/*
 * O que se escreve num campo de uma ação, conferido e gravado nos ajustes. Serve ao plano de uma
 * automação e à ação pedida na hora.
 */

import { z } from "zod";
import type { ParamDescription } from "../kernel/description.ts";
import { plainText } from "../model/data.ts";
import type { FlowDiagram, FlowNode } from "../model/flow.ts";
import { stepData } from "./action-steps.ts";
import type { FlowAction } from "./actions.ts";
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

export const valueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);
/** Aceita também o objeto aninhado (`filter: { money }`), que a IA às vezes escreve. */
export const paramsSchema = z
  .record(z.string(), z.union([valueSchema, z.record(z.string(), valueSchema)]))
  .default({});

/** O que só cada tipo de campo precisa dizer a quem escreve. */
const HINTS: Partial<Record<ParamDescription["kind"], string>> = {
  comparison: ": equals|differs|contains|greater|less|empty",
  weekdays: ": lista com domingo|segunda|terça|quarta|quinta|sexta|sábado",
  flag: ": sim|não",
};

/** Como um campo se apresenta a quem escreve: nome, se é obrigatório, rótulo e opções. */
export function paramText({ name, label, required, options, kind }: ParamDescription): string {
  const values = options ? `: ${Object.keys(options).filter(Boolean).join("|")}` : "";
  return `${name}${required ? "*" : ""} (${label}${values}${HINTS[kind] ?? ""})`;
}

const plain = (text: string) => plainText(text).replace(/-feira\b/g, "");

/** A opção que a pessoa quis dizer: o valor, o nome, ou o único nome que contém o que ela disse. */
function chosen(written: string, choices: readonly Choice[]): string | null {
  const wanted = plain(written);
  const exact = choices.find(({ value, label }) => value === written || plain(label) === wanted);
  if (exact) return exact.value;
  // Entre opções de número (1, 7 ou 30 dias), a primeira que cobre o que se pediu.
  const number = Number(written);
  if (
    wanted !== "" &&
    !Number.isNaN(number) &&
    choices.every((c) => !Number.isNaN(Number(c.value)))
  ) {
    return choices.find(({ value }) => Number(value) >= number)?.value ?? null;
  }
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
  const iso = param.kind === "date" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(raw)) : null;
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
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

export function contextOf(
  diagram: FlowDiagram,
  node: FlowNode,
  action: FlowAction,
  directory: Directory,
): ParamContext {
  const { fields } = stepData(diagram, node, action);
  return { ...directory, kinds: Object.fromEntries(fields.map((f) => [f.name, f.kind])) };
}

export type WrittenStep = {
  params?: z.input<typeof paramsSchema> | undefined;
  /** false para agir uma vez só, não em cada item. */
  each?: boolean | undefined;
};

/** `{ filter: { money } }` é o mesmo que `filter.money`. */
function flat(params: WrittenStep["params"] = {}): Record<string, Raw> {
  return Object.fromEntries(
    Object.entries(params).flatMap(([name, value]) =>
      typeof value === "object" && !Array.isArray(value)
        ? Object.entries(value).map(([inner, raw]) => [`${name}.${inner}`, raw] as const)
        : [[name, value] as const],
    ),
  );
}

/** A IA às vezes chama o campo pelo rótulo (`agenda` em vez de `calendar`). */
function named(given: Record<string, Raw>, action: FlowAction): Record<string, Raw> {
  return Object.fromEntries(
    Object.entries(given).map(([key, raw]) => {
      const labelled = action.params.find((param) => plain(param.label) === plain(key));
      const isName = action.params.some((param) => param.name === key);
      return [isName ? key : (labelled?.name ?? key), raw];
    }),
  );
}

/** Os campos escritos no bloco recém-posto; o que ficou faltando vira pergunta. */
export function configure(
  diagram: FlowDiagram,
  node: FlowNode,
  action: FlowAction,
  step: WrittenStep,
  directory: Directory,
): { node: FlowNode; problems: string[] } {
  const given = named(flat(step.params), action);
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
      const there = choicesOf(param, settings, context)?.map(({ label }) => label) ?? [];
      const listed = there.length === 0 ? "" : ` Há: ${there.slice(0, 12).join(", ")}.`;
      problems.push(`${action.title}: falta ${param.label.toLowerCase()}.${listed}`);
    }
  }
  return { node: { ...node, settings } as FlowNode, problems };
}
