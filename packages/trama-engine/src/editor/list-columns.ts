/* As colunas dos itens de cada lista, para os campos de um passo que age item por item. */

import type { FlowData, FlowField } from "../model/data.ts";
import type { FlowDiagram } from "../model/flow.ts";
import { columnsOf } from "../model/list.ts";

const columns = (text: string[], rest: Record<string, FlowField["kind"]> = {}): FlowField[] => [
  ...text.map((name) => ({ name, kind: "text" as const })),
  ...Object.entries(rest).map(([name, kind]) => ({ name, kind })),
];

const GITHUB_ITEM = columns(["titulo", "autor", "link", "criado"], { numero: "number" });

const KNOWN: Record<string, FlowField[]> = {
  tarefas: columns(["id", "titulo", "tipo", "situacao", "milestone"], {
    prazo: "date",
    valor: "number",
  }),
  milestones: columns(["id", "titulo", "situacao"], {
    prazo: "date",
    tarefas: "number",
    concluidas: "number",
  }),
  eventos: columns(["evento", "titulo", "local", "descricao"], {
    dia: "date",
    inicio: "time",
    fim: "time",
  }),
  linhas: columns([], { linha: "number" }),
  arquivos: columns(["arquivo_id", "arquivo", "link"]),
  issues: GITHUB_ITEM,
  pull_requests: GITHUB_ITEM,
};

/** `arrived` é o que o ensaio trouxe: as colunas de verdade, como os títulos de uma planilha. */
export function itemColumns(
  diagram: FlowDiagram,
  list: string,
  arrived: FlowData = {},
): FlowField[] {
  // Um código antes muda as colunas: valem as que ele entrega.
  const code = [...diagram.nodes]
    .reverse()
    .find((node) => node.type === "node" && node.settings.list === list);
  const declared = code?.type === "node" ? code.settings.outputs : (KNOWN[list] ?? []);
  const found = new Map<string, FlowField>(declared.map((field) => [field.name, field]));
  for (const field of columnsOf(arrived[list])) found.set(field.name, field);
  return [...found.values()];
}
