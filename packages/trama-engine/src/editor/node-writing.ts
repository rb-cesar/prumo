/* Ajuda a escrever um Node novo: ele nasce já recebendo e entregando o que vem antes. */

import { FIELD_NAME } from "../model/data.ts";
import type { ArrivingField } from "../model/diagram.ts";
import type { FlowNodeOf } from "../model/flow.ts";
import { examplesOf } from "../node/node.ts";

export function starterSettings(
  arriving: readonly ArrivingField[],
): FlowNodeOf<"node">["settings"] {
  const fields = arriving.filter(({ name }) => FIELD_NAME.test(name));
  const outputs = fields.map(({ name, kind }) => ({ name, kind }));
  const names = outputs.map((field) => field.name);
  const body = names.length === 0 ? "return {};" : `return {\n  ${names.join(",\n  ")},\n};`;
  const sample = Object.fromEntries(fields.map(({ name, example }) => [name, example]));
  return { name: "Node", inputs: fields, body, outputs, sampleOutput: examplesOf(outputs, sample) };
}
