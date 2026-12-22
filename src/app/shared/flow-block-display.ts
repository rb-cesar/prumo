/* Como cada bloco dos fluxos aparece: nome, ícone, de onde vêm os dados e para onde vão. */

import type { IconName } from "@/app/components/atoms/icon";
import type {
  FlowBlockFamily,
  FlowNodeType,
  FlowPort,
  InspectedBlock,
} from "@/controllers/flow.controller";
import type { Milestone } from "@/schemas/milestone.schema";
import { type PhrasePart, phraseOf } from "./flow-block-phrase";

type BlockDisplay = {
  title: string;
  icon: IconName;
  /** O conector, nas pontas; no meio, o que o bloco faz com os dados. */
  source: string;
  /** Os dados que saem dele; `null` em quem só os deixa passar e nas saídas. */
  dataName: string | null;
};

/** Um bloco novo do motor precisa de uma linha aqui, e o TypeScript cobra. */
export const BLOCK_DISPLAYS: Record<FlowNodeType, BlockDisplay> = {
  "task-created": {
    title: "Tarefa criada",
    icon: "tasks",
    source: "Tarefas",
    dataName: "a tarefa",
  },
  "task-closed": {
    title: "Tarefa fechada",
    icon: "tasks",
    source: "Tarefas",
    dataName: "a tarefa",
  },
  daily: { title: "Todo dia", icon: "clock", source: "Relógio", dataName: "a data e a hora" },
  condition: {
    title: "Sim ou não?",
    icon: "split",
    source: "Escolhe o caminho",
    dataName: null,
  },
  wait: { title: "Esperar", icon: "clock", source: "Segura o fluxo", dataName: null },
  script: {
    title: "Tratar dados",
    icon: "code",
    source: "Com JavaScript",
    dataName: "o que foi tratado",
  },
  "create-task": { title: "Criar tarefa", icon: "tasks", source: "Tarefas", dataName: null },
  "change-due-date": {
    title: "Mudar o prazo",
    icon: "calendar",
    source: "Tarefas",
    dataName: null,
  },
  notify: { title: "Avisar", icon: "bell", source: "Avisos", dataName: null },
};

export const FAMILY_DISPLAYS: Record<FlowBlockFamily, { label: string; icon: IconName }> = {
  input: { label: "Entrada", icon: "entry" },
  treatment: { label: "Tratamento", icon: "treatment" },
  output: { label: "Saída", icon: "exit" },
};

const PORT_LABELS: Record<FlowPort, string> = { out: "", yes: "sim", no: "não" };

export type FlowBlockView = {
  id: string;
  title: string;
  icon: IconName;
  family: FlowBlockFamily;
  familyLabel: string;
  familyIcon: IconName;
  /** "Vem de Tarefas" ou "Entra a tarefa". */
  enters: { label: string; text: string };
  leaves: { label: string; text: string };
  phrase: PhrasePart[];
  asksApproval: boolean;
  isLoose: boolean;
  ports: Array<{ port: FlowPort; label: string }>;
};

/** Tudo o que o desenho de um bloco mostra. */
export function flowBlockView(
  block: InspectedBlock,
  milestones: readonly Milestone[],
): FlowBlockView {
  const { node, family, dataFrom, isLoose, asksApproval } = block;
  const { title, icon, source, dataName } = BLOCK_DISPLAYS[node.type];
  const received = dataFrom === null ? "nada ainda" : BLOCK_DISPLAYS[dataFrom].dataName;
  return {
    id: node.id,
    title,
    icon,
    family,
    familyLabel: FAMILY_DISPLAYS[family].label,
    familyIcon: FAMILY_DISPLAYS[family].icon,
    enters:
      family === "input"
        ? { label: "Vem de", text: source }
        : { label: "Entra", text: received ?? "" },
    leaves:
      family === "output"
        ? { label: "Vai para", text: source }
        : { label: "Sai", text: dataName ?? received ?? "" },
    phrase: phraseOf(block, milestones),
    asksApproval,
    isLoose,
    ports: block.ports.map((port) => ({ port, label: PORT_LABELS[port] })),
  };
}
