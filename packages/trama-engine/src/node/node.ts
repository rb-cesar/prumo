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

const EXAMPLE_BY_KIND: Record<FlowFieldKind, string | number> = {
  text: "texto",
  number: 1,
  date: "2026-12-31",
  time: "08:00",
};

/** O que sai, com um valor de exemplo em cada campo: o que o ensaio deu ou um qualquer do tipo. */
export function examplesOf(
  outputs: readonly NodeOutputField[],
  rehearsed: FlowData = {},
): FlowData {
  return Object.fromEntries(
    outputs.map(({ name, kind }) => {
      const value = rehearsed[name];
      // O que veio vazio fica vazio: inventar um valor esconderia isso.
      if (value === null) return [name, null];
      return [name, fits(value, kind) ? (value as string | number) : EXAMPLE_BY_KIND[kind]];
    }),
  );
}

export type ShapedOutput = { ok: true; data: FlowData } | { ok: false; detail: string };

const KIND_NAMES: Record<FlowFieldKind, string> = {
  text: "um texto",
  number: "um número",
  date: "uma data",
  time: "uma hora",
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

export const commonNode = defineTreatment({
  type: "node",
  family: "treatment",
  settings: z.object({
    name: z.string(),
    inputs: z.array(inputFieldSchema),
    /** Só o corpo: a assinatura é montada com os campos que entram e não se edita. */
    body: z.string(),
    outputs: z.array(outputFieldSchema),
    /** O que saiu com os exemplos; `null` se o código ainda não funciona. */
    sampleOutput: flowDataSchema.nullable(),
  }),
  initialSettings: { name: "Node", inputs: [], body: "", outputs: [], sampleOutput: null },
  ports: ["out"],
  isIncomplete: ({ inputs, outputs }) => hasBadNames(inputs) || hasBadNames(outputs),
  needs: ({ inputs }) => inputs.map(({ name, kind }) => ({ name, kind })),
  sampleOutput: ({ outputs, sampleOutput }) =>
    sampleOutput === null ? null : examplesOf(outputs, sampleOutput),
  async run({ settings, input, tools }) {
    const argumentNames = settings.inputs.map((field) => field.name);
    const received: FlowData = {};
    for (const { name, kind } of settings.inputs) {
      const value = input[name] ?? null;
      if (value !== null && !fits(value, kind)) return failed("invalid-data", name);
      received[name] = value;
    }
    const outcome = await tools.scripts.run({
      argumentNames,
      body: settings.body,
      input: received,
    });
    if (!outcome.ok) return failed(outcome.reason, outcome.detail);
    if (outcome.output === null) return { kind: "continue", port: "out", output: null };
    const shaped = shapeOutput(settings.outputs, outcome.output);
    return shaped.ok
      ? { kind: "continue", port: "out", output: shaped.data }
      : failed("output-mismatch", shaped.detail);
  },
});
