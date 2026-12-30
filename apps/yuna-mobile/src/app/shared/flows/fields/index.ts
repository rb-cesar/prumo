/* Os campos de cada bloco. Um serviço novo entra com o seu arquivo e uma linha aqui. */

import type { FlowNode } from "trama-engine/editor";
import { calendarFields } from "./calendar.fields";
import { conditionFields } from "./condition.fields";
import { driveFields } from "./drive.fields";
import type { FieldContext, FieldSpec, Settings } from "./field-spec";
import { gitHubFields } from "./github.fields";
import { milestoneFields } from "./milestone.fields";
import { sheetsFields } from "./sheets.fields";
import { taskFields } from "./task.fields";
import { TRIGGER_FIELDS } from "./trigger.fields";

export type { FieldContext, FieldSpec } from "./field-spec";

type Build = (settings: Settings, context: FieldContext) => FieldSpec[];

const BY_TYPE: Record<string, Build> = {
  "task-action": taskFields,
  condition: conditionFields,
  "milestone-action": milestoneFields,
  "calendar-action": calendarFields,
  "sheets-action": sheetsFields,
  "drive-action": driveFields,
  "github-action": gitHubFields,
  ...TRIGGER_FIELDS,
};

/** Vazio para o código, que tem tela própria, e para um bloco que este app não monta. */
export function fieldsOf(node: FlowNode, context: FieldContext): FieldSpec[] {
  return BY_TYPE[node.type]?.(node.settings as Settings, context) ?? [];
}
