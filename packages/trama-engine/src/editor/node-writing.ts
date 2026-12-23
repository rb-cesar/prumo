/* Ajuda a escrever um Node novo: ele nasce já recebendo e entregando o que vem antes. */

import { FIELD_NAME, type FlowData, kindOf } from "../model/data.ts";
import type { FlowNodeOf } from "../model/flow.ts";
import { examplesOf } from "../node/node.ts";

export function starterSettings(incoming: FlowData): FlowNodeOf<"node">["settings"] {
  const inputs = Object.entries(incoming)
    .filter(([name]) => FIELD_NAME.test(name))
    .map(([name, example]) => ({ name, kind: kindOf(example), example }));
  const outputs = inputs.map(({ name, kind }) => ({ name, kind }));
  const names = outputs.map((field) => field.name);
  const body = names.length === 0 ? "return {};" : `return {\n  ${names.join(",\n  ")},\n};`;
  return { name: "Node", inputs, body, outputs, sampleOutput: examplesOf(outputs, incoming) };
}
