/*
 * O Node comum: entra, roda o código da pessoa, sai. Quem monta define os campos que entram e os que
 * saem; o Node só enxerga a própria entrada, sem saber de quem veio nem quem recebe.
 */

import { z } from "zod";
import { defineTreatment, failed } from "../kernel/block.ts";
import {
  FIELD_NAME,
  type FlowData,
  type FlowFieldKind,
  fits,
  flowDataSchema,
  flowFieldKindSchema,
} from "../model/data.ts";
import { itemsOf } from "../model/each.ts";
import type { ScriptSandbox } from "../ports/script-sandbox.ts";

const nameSchema = z.string().regex(FIELD_NAME, "invalid-field-name");

/** Nomes que o código consegue usar, sem repetir. */
const hasBadNames = (fields: ReadonlyArray<{ name: string }>) =>
  fields.some(({ name }) => !FIELD_NAME.test(name)) ||
  new Set(fields.map(({ name }) => name)).size !== fields.length;

/** Um campo que entra, com o exemplo que o editor usa no lugar do valor de verdade. */
const inputFieldSchema = z.object({
  name: nameSchema,
  kind: flowFieldKindSchema,
  example: z.json(),
});
const outputFieldSchema = z.object({ name: nameSchema, kind: flowFieldKindSchema });

export type NodeInputField = z.output<typeof inputFieldSchema>;
export type NodeOutputField = z.output<typeof outputFieldSchema>;

/**
 * O que sai, campo a campo: o que o ensaio deu, ou vazio. Um Node nunca inventa valor: se o campo não
 * veio no teste, ou veio de outro tipo, fica vazio.
 */
export function examplesOf(
  outputs: readonly NodeOutputField[],
  rehearsed: FlowData = {},
): FlowData {
  return Object.fromEntries(
    outputs.map(({ name, kind }) => {
      const value = rehearsed[name] ?? null;
      return [name, value !== null && fits(value, kind) ? value : null];
    }),
  );
}

export type ShapedOutput = { ok: true; data: FlowData } | { ok: false; detail: string };

const KIND_NAMES: Record<FlowFieldKind, string> = {
  text: "um texto",
  number: "um número",
  date: "uma data",
  time: "uma hora",
  list: "uma lista de itens simples",
};

/** Deixa só os campos combinados. Um campo pode vir `null`, mas não faltar nem vir de outro tipo. */
export function shapeOutput(outputs: readonly NodeOutputField[], returned: FlowData): ShapedOutput {
  const data: FlowData = {};
  for (const { name, kind } of outputs) {
    const value = returned[name];
    if (value === undefined) return { ok: false, detail: `Falta “${name}” no return.` };
    // Um texto vazio ainda é um texto.
    const isEmptyText = kind === "text" && value === "";
    if (value !== null && !isEmptyText && !fits(value, kind)) {
      return { ok: false, detail: `“${name}” deveria ser ${KIND_NAMES[kind]}.` };
    }
    data[name] = value;
  }
  return { ok: true, data };
}

/** O teto de itens que o código trata de uma vez. */
const MAX_LIST_ITEMS = 200;

export const commonNode = defineTreatment({
  type: "node",
  family: "treatment",
  actions: [
    {
      operation: "code",
      title: "Código",
      purpose: "Trata o dado com JavaScript.",
      listKey: "list",
      params: [],
    },
  ],
  settings: z.object({
    name: z.string(),
    inputs: z.array(inputFieldSchema),
    /** Só o corpo: a assinatura é montada com os campos que entram e não se edita. */
    body: z.string(),
    outputs: z.array(outputFieldSchema),
    /** O que saiu com os exemplos; `null` se o código ainda não funciona. */
    sampleOutput: flowDataSchema.nullable(),
    /**
     * A lista que o código trata item por item: os campos que entram e saem são as colunas dela.
     * `null` roda uma vez, com o que chegou.
     */
    list: z.string().nullable().optional(),
  }),
  initialSettings: {
    name: "Node",
    inputs: [],
    body: "",
    outputs: [],
    sampleOutput: null,
  },
  ports: ["out"],
  isIncomplete: ({ inputs, outputs }) => hasBadNames(inputs) || hasBadNames(outputs),
  needs: ({ inputs, list = null }) =>
    list === null
      ? inputs.map(({ name, kind }) => ({ name, kind }))
      : [{ name: list, kind: "list" }],
  sampleOutput: ({ outputs, sampleOutput, list = null }) => {
    if (sampleOutput === null) return null;
    if (list === null) return examplesOf(outputs, sampleOutput);
    const items = sampleOutput[list];
    return { [list]: Array.isArray(items) ? items : [] };
  },
  async run({ settings, input, tools }) {
    const outcome = await runNodeCode(settings, input, tools.scripts);
    if (!outcome.ok) return failed(outcome.reason, outcome.detail);
    return { kind: "continue", port: "out", output: outcome.output };
  },
});

export type NodeSettings = z.output<typeof commonNode.settings>;

export type NodeRun =
  | { ok: true; output: FlowData | null; returned: FlowData | null }
  | {
      ok: false;
      reason: "invalid-data" | "script-error" | "script-timeout" | "output-mismatch";
      detail: string;
      returned: FlowData | null;
    };

async function runOnce(
  { inputs, outputs, body }: NodeSettings,
  input: FlowData,
  sandbox: ScriptSandbox,
): Promise<NodeRun> {
  const argumentNames = inputs.map((field) => field.name);
  const received: FlowData = {};
  for (const { name, kind } of inputs) {
    const value = input[name] ?? null;
    if (value !== null && !fits(value, kind)) {
      return { ok: false, reason: "invalid-data", detail: name, returned: null };
    }
    received[name] = value;
  }
  const outcome = await sandbox.run({ argumentNames, body, input: received });
  if (!outcome.ok) {
    return { ok: false, reason: outcome.reason, detail: outcome.detail, returned: null };
  }
  const returned = outcome.output;
  if (returned === null) return { ok: true, output: null, returned };
  const shaped = shapeOutput(outputs, returned);
  return shaped.ok
    ? { ok: true, output: shaped.data, returned }
    : { ok: false, reason: "output-mismatch", detail: shaped.detail, returned };
}

/**
 * O código do Node sobre o que chegou: uma vez, ou uma por item da lista. Um item que devolve `null`
 * fica de fora. É o mesmo no fluxo de verdade e no teste.
 */
export async function runNodeCode(
  settings: NodeSettings,
  input: FlowData,
  sandbox: ScriptSandbox,
): Promise<NodeRun> {
  const { list = null } = settings;
  if (list === null) return runOnce(settings, input, sandbox);
  const items = itemsOf(input, list, MAX_LIST_ITEMS);
  if (typeof items === "string") {
    return { ok: false, reason: "invalid-data", detail: items, returned: null };
  }
  const results: FlowData[] = [];
  let returned: FlowData | null = null;
  for (const [index, item] of items.entries()) {
    const outcome = await runOnce(settings, item, sandbox);
    if (!outcome.ok) return { ...outcome, detail: `Item ${index + 1}: ${outcome.detail}` };
    returned ??= outcome.returned;
    if (outcome.output !== null) results.push(outcome.output);
  }
  return { ok: true, output: { [list]: results as FlowData[string] }, returned };
}
