/* Como cada bloco dos fluxos aparece: nome, ícone e de onde vêm os dados. */

import type { FlowBlockFamily, FlowNodeType } from "trama-engine/editor";
import type { IconName } from "@/app/components/atoms/icon";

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
    icon: "flag",
    source: "Milestone",
    dataName: "a tarefa",
  },
  "task-closed": {
    title: "Tarefa concluída",
    icon: "flag",
    source: "Milestone",
    dataName: "a tarefa",
  },
  "task-trigger": { title: "Tarefa", icon: "tasks", source: "Tarefa", dataName: "a tarefa" },
  daily: { title: "Horário", icon: "clock", source: "Horário", dataName: "a data e a hora" },
  "calendar-trigger": {
    title: "Google Agenda",
    icon: "calendar",
    source: "Google Agenda",
    dataName: "o evento",
  },
  node: { title: "Node", icon: "code", source: "Node", dataName: "o que foi tratado" },
  "create-task": { title: "Criar tarefa", icon: "flag", source: "Milestone", dataName: null },
  "task-action": { title: "Tarefa", icon: "tasks", source: "Tarefa", dataName: null },
  "calendar-action": {
    title: "Google Agenda",
    icon: "calendar",
    source: "Google Agenda",
    dataName: null,
  },
  notify: { title: "Aviso", icon: "bell", source: "Aviso", dataName: null },
};

export const FAMILY_DISPLAYS: Record<
  FlowBlockFamily,
  { label: string; verb: string; icon: IconName }
> = {
  input: { label: "Trigger", verb: "começa", icon: "entry" },
  treatment: { label: "Node", verb: "trata", icon: "treatment" },
  output: { label: "Action", verb: "faz", icon: "exit" },
};

export type PluginDisplay = {
  id: string;
  title: string;
  description: string;
  icon: IconName;
  family: "input" | "output";
  types: readonly FlowNodeType[];
};

/** O que aparece para escolher em cada aba: só plugins. */
export const PLUGINS: readonly PluginDisplay[] = [
  {
    id: "milestone-trigger",
    title: "Milestone",
    description: "tarefas de um milestone",
    icon: "flag",
    family: "input",
    types: ["task-closed", "task-created"],
  },
  {
    id: "task-trigger",
    title: "Tarefa",
    description: "uma tarefa específica",
    icon: "tasks",
    family: "input",
    types: ["task-trigger"],
  },
  {
    id: "schedule",
    title: "Horário",
    description: "todo dia, numa hora",
    icon: "clock",
    family: "input",
    types: ["daily"],
  },
  {
    id: "calendar-trigger",
    title: "Google Agenda",
    description: "um evento da sua agenda",
    icon: "calendar",
    family: "input",
    types: ["calendar-trigger"],
  },
  {
    id: "milestone-action",
    title: "Milestone",
    description: "criar tarefa nele",
    icon: "flag",
    family: "output",
    types: ["create-task"],
  },
  {
    id: "task-action",
    title: "Tarefa",
    description: "concluir, mudar prazo ou valor",
    icon: "tasks",
    family: "output",
    types: ["task-action"],
  },
  {
    id: "calendar-action",
    title: "Google Agenda",
    description: "criar ou mudar um evento",
    icon: "calendar",
    family: "output",
    types: ["calendar-action"],
  },
  {
    id: "notice",
    title: "Aviso",
    description: "mostrar uma mensagem no Prumo",
    icon: "bell",
    family: "output",
    types: ["notify"],
  },
];
