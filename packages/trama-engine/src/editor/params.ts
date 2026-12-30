/*
 * Ler e gravar o que se preenche numa ação. O formulário do app e quem monta um plano por texto usam os
 * mesmos: o que se escreve e o que se escolhe vira ajuste num lugar só.
 */

import type { ParamDescription } from "../kernel/description.ts";
import { COMPARISONS_BY_KIND, type Comparison } from "../model/comparison.ts";
import type { FlowFieldKind } from "../model/data.ts";
import { parseText, parseValue, writtenOf } from "../model/written-value.ts";

export type Settings = Record<string, unknown>;
export type Choice = { value: string; label: string };
export type Named = { id: string; name: string };

/** O que há para escolher fora do desenho. */
export type Directory = {
  calendars: readonly Named[];
  spreadsheets: readonly Named[];
  repositories: readonly string[];
  tasks: readonly Named[];
  milestones: readonly Named[];
};

export type ParamContext = Directory & {
  /** Os dados que chegam ao passo, pelo nome. */
  kinds: Readonly<Record<string, FlowFieldKind>>;
};

/** Uma lista nas linhas e nos dias da semana; um texto no resto. */
export type Written = string | string[];

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

const COMPARISON_LABELS: Record<Comparison, string> = {
  equals: "for igual a",
  differs: "for diferente de",
  contains: "contiver",
  greater: "for maior que",
  less: "for menor que",
  "at-least": "for pelo menos",
  "at-most": "for no máximo",
  empty: "estiver vazio",
  filled: "estiver preenchido",
};

/** A tarefa que começou o fluxo. */
const FLOW = "flow";

const arriving = (name: string): Choice => ({ value: `{${name}}`, label: `{${name}}` });
const namedChoices = (items: readonly Named[]): Choice[] =>
  items.map(({ id, name }) => ({ value: id, label: name }));
const fieldIn = (written: string) => /^\{(.+)\}$/.exec(written)?.[1] ?? null;

const kindOfSettings = (settings: Settings) =>
  (settings.kind as FlowFieldKind | undefined) ?? "text";

type Choices = (param: ParamDescription, settings: Settings, context: ParamContext) => Choice[];

const CHOICES: Partial<Record<ParamDescription["kind"], Choices>> = {
  choice: ({ options = {} }) => Object.entries(options).map(([value, label]) => ({ value, label })),
  flag: () => [
    { value: "no", label: "Não" },
    { value: "yes", label: "Sim" },
  ],
  weekdays: () => WEEKDAYS.map((label, day) => ({ value: String(day), label })),
  calendar: (_param, _settings, { calendars }) => namedChoices(calendars),
  spreadsheet: (_param, _settings, { spreadsheets }) => namedChoices(spreadsheets),
  repository: (_param, _settings, { repositories }) =>
    repositories.map((name) => ({ value: name, label: name })),
  "task-id": (_param, _settings, { tasks }) => namedChoices(tasks),
  "milestone-id": ({ required, noneLabel = "Nenhum" }, _settings, { milestones }) => [
    ...(required ? [] : [{ value: "", label: noneLabel }]),
    ...namedChoices(milestones),
  ],
  "task-target": (_param, _settings, { kinds, tasks }) => [
    { value: FLOW, label: "A que começou o fluxo" },
    ...Object.keys(kinds)
      .filter((name) => name === "id" || name.endsWith("_id"))
      .map(arriving),
    ...namedChoices(tasks),
  ],
  "milestone-target": (_param, settings, { milestones }) => [
    ...(typeof settings.idField === "string" ? [arriving(settings.idField)] : []),
    ...namedChoices(milestones),
  ],
  "arriving-field": (_param, _settings, { kinds }) =>
    Object.keys(kinds).map((name) => ({ value: name, label: name })),
  comparison: (_param, settings) =>
    COMPARISONS_BY_KIND[kindOfSettings(settings)].map((value) => ({
      value,
      label: COMPARISON_LABELS[value],
    })),
};

/** `null` para o que se escreve. */
export const choicesOf = (
  param: ParamDescription,
  settings: Settings,
  context: ParamContext,
): Choice[] | null => CHOICES[param.kind]?.(param, settings, context) ?? null;

function valueAt(settings: Settings, path: string): unknown {
  const [head = "", tail] = path.split(".");
  return tail === undefined ? settings[head] : (settings[head] as Settings | undefined)?.[tail];
}

function withValue(settings: Settings, path: string, value: unknown): Settings {
  const [head = "", tail] = path.split(".");
  if (tail === undefined) return { ...settings, [head]: value };
  return { ...settings, [head]: { ...(settings[head] as Settings | undefined), [tail]: value } };
}

type Target =
  | { from: "flow" }
  | { from: "task"; taskId: string | null }
  | { from: "field"; name: string };

/** Os que guardam o que se escreve. */
const WRITTEN = new Set(["text", "text-value", "date", "time", "number", "operand"]);

export function readParam({ name, kind }: ParamDescription, settings: Settings): Written {
  const value = valueAt(settings, name);
  if (WRITTEN.has(kind)) return writtenOf(value as never);
  if (kind === "rows") return ((value as never[] | undefined) ?? []).map((row) => writtenOf(row));
  if (kind === "weekdays") return ((value as number[] | undefined) ?? []).map(String);
  if (kind === "flag") return value ? "yes" : "no";
  if (kind === "calendar" || kind === "spreadsheet") {
    return (value as Named | null | undefined)?.id ?? "";
  }
  if (kind === "task-target") {
    const target = value as Target;
    if (target.from === "field") return `{${target.name}}`;
    return target.from === "task" ? (target.taskId ?? "") : FLOW;
  }
  if (kind === "milestone-target" && typeof settings.idField === "string") {
    return `{${settings.idField}}`;
  }
  return String(value ?? "");
}

type Write = (
  param: ParamDescription,
  settings: Settings,
  written: string,
  context: ParamContext,
) => Settings;

const asValue: Write = ({ name, kind }, settings, written) => {
  const valueKind = kind === "text-value" ? "text" : (kind as "date" | "time" | "number");
  return withValue(settings, name, parseValue(written, valueKind));
};

const asNamed =
  (items: (context: ParamContext) => readonly Named[]): Write =>
  ({ name }, settings, written, context) =>
    withValue(settings, name, items(context).find((item) => item.id === written) ?? null);

const asIs: Write = ({ name, isNumeric }, settings, written) => {
  const value = written === "" ? null : isNumeric ? Number(written) : written;
  return withValue(settings, name, value);
};

const WRITE: Partial<Record<ParamDescription["kind"], Write>> = {
  text: ({ name }, settings, written, { kinds }) =>
    withValue(settings, name, parseText(written, kinds)),
  "text-value": asValue,
  date: asValue,
  time: asValue,
  number: asValue,
  operand: ({ name }, settings, written) =>
    withValue(settings, name, parseValue(written, kindOfSettings(settings))),
  flag: ({ name }, settings, written) => withValue(settings, name, written === "yes"),
  clock: ({ name }, settings, written) =>
    withValue(settings, name, written.trim().padStart(5, "0")),
  calendar: asNamed(({ calendars }) => calendars),
  spreadsheet: asNamed(({ spreadsheets }) => spreadsheets),
  "task-target": ({ name }, settings, written) => {
    const field = fieldIn(written);
    const target: Target = field
      ? { from: "field", name: field }
      : written === FLOW
        ? { from: "flow" }
        : { from: "task", taskId: written };
    return withValue(settings, name, target);
  },
  "milestone-target": (_param, settings, written) => {
    const field = fieldIn(written);
    return { ...settings, idField: field, milestoneId: field ? null : written };
  },
  // O tipo do dado escolhido decide como ele se compara.
  "arriving-field": ({ name }, settings, written, { kinds }) => ({
    ...withValue(settings, name, written),
    kind: kinds[written] ?? "text",
  }),
};

export function writeParam(
  param: ParamDescription,
  settings: Settings,
  written: Written,
  context: ParamContext,
): Settings {
  if (Array.isArray(written)) {
    const value =
      param.kind === "weekdays"
        ? written.map(Number).sort()
        : written.map((row) => parseText(row, context.kinds));
    return withValue(settings, param.name, value);
  }
  return (WRITE[param.kind] ?? asIs)(param, settings, written, context);
}

/** O que aparece para preencher, do jeito que os ajustes estão. */
export const visibleParams = (params: readonly ParamDescription[], settings: Settings) =>
  params.filter((param) => param.when?.(settings) ?? true);
