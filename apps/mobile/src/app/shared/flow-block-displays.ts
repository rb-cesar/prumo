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
  "manual-trigger": {
    title: "Rodar na mão",
    icon: "play",
    source: "Você",
    dataName: "a data e a hora",
  },
  "milestone-trigger": {
    title: "Milestone",
    icon: "flag",
    source: "Milestone",
    dataName: "a tarefa",
  },
  "task-trigger": { title: "Tarefa", icon: "tasks", source: "Tarefa", dataName: "a tarefa" },
  "schedule-trigger": {
    title: "Horário",
    icon: "clock",
    source: "Horário",
    dataName: "a data e a hora",
  },
  "calendar-trigger": {
    title: "Google Agenda",
    icon: "calendar",
    source: "Google Agenda",
    dataName: "o evento",
  },
  "github-trigger": {
    title: "GitHub",
    icon: "github",
    source: "GitHub",
    dataName: "a issue ou o pull request",
  },
  "gmail-trigger": { title: "Gmail", icon: "bell", source: "Gmail", dataName: "o e-mail" },
  "gmail-action": { title: "Gmail", icon: "bell", source: "Gmail", dataName: "o resultado" },
  condition: { title: "Condição", icon: "split", source: "Condição", dataName: null },
  filter: { title: "Filter", icon: "filter", source: "Filter", dataName: null },
  map: { title: "Map", icon: "map", source: "Map", dataName: null },
  "sheets-trigger": {
    title: "Google Planilhas",
    icon: "sheet",
    source: "Google Planilhas",
    dataName: "as linhas",
  },
  node: { title: "Node", icon: "code", source: "Node", dataName: "o que foi tratado" },
  "milestone-action": {
    title: "Criar tarefa",
    icon: "flag",
    source: "Milestone",
    dataName: "o resultado",
  },
  "task-action": { title: "Tarefa", icon: "tasks", source: "Tarefa", dataName: "o resultado" },
  "calendar-action": {
    title: "Google Agenda",
    icon: "calendar",
    source: "Google Agenda",
    dataName: "o resultado",
  },
  "github-action": { title: "GitHub", icon: "github", source: "GitHub", dataName: "o resultado" },
  "sheets-action": {
    title: "Google Planilhas",
    icon: "sheet",
    source: "Google Planilhas",
    dataName: "o resultado",
  },
  "drive-action": {
    title: "Google Drive",
    icon: "file",
    source: "Google Drive",
    dataName: "o resultado",
  },
  "notice-action": { title: "Aviso", icon: "bell", source: "Aviso", dataName: "o resultado" },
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
  title: string;
  description: string;
  icon: IconName;
  family: "input" | "output";
  type: FlowNodeType;
};

/** Os Nodes do meio: tratam os dados, sem plugin. */
export const TREATMENT_NODES: ReadonlyArray<{
  type: FlowNodeType;
  title: string;
  description: string;
  icon: IconName;
}> = [
  {
    type: "condition",
    title: "Condição",
    description: "segue por Sim ou por Não",
    icon: "split",
  },
  {
    type: "filter",
    title: "Filter",
    description: "fica só com alguns itens de uma lista",
    icon: "filter",
  },
  { type: "map", title: "Map", description: "muda as colunas de cada item", icon: "map" },
  { type: "node", title: "Node", description: "trata os dados com o seu código", icon: "code" },
];

/** O que aparece para escolher em cada aba: só plugins, um Node de cada plugin por aba. */
export const PLUGINS: readonly PluginDisplay[] = [
  {
    title: "Rodar na mão",
    description: "quando você tocar em Rodar",
    icon: "play",
    family: "input",
    type: "manual-trigger",
  },
  {
    title: "Milestone",
    description: "tarefas de um milestone",
    icon: "flag",
    family: "input",
    type: "milestone-trigger",
  },
  {
    title: "Tarefa",
    description: "uma tarefa específica",
    icon: "tasks",
    family: "input",
    type: "task-trigger",
  },
  {
    title: "Horário",
    description: "todo dia, numa hora",
    icon: "clock",
    family: "input",
    type: "schedule-trigger",
  },
  {
    title: "Google Agenda",
    description: "um evento da sua agenda",
    icon: "calendar",
    family: "input",
    type: "calendar-trigger",
  },
  {
    title: "GitHub",
    description: "issues e pull requests",
    icon: "github",
    family: "input",
    type: "github-trigger",
  },
  {
    title: "Google Planilhas",
    description: "trazer as linhas, num horário",
    icon: "sheet",
    family: "input",
    type: "sheets-trigger",
  },
  {
    title: "Milestone",
    description: "criar tarefa nele",
    icon: "flag",
    family: "output",
    type: "milestone-action",
  },
  {
    title: "Tarefa",
    description: "criar, concluir, mudar prazo ou valor",
    icon: "tasks",
    family: "output",
    type: "task-action",
  },
  {
    title: "Google Agenda",
    description: "criar ou mudar um evento",
    icon: "calendar",
    family: "output",
    type: "calendar-action",
  },
  {
    title: "Google Planilhas",
    description: "criar planilha ou adicionar linha",
    icon: "sheet",
    family: "output",
    type: "sheets-action",
  },
  {
    title: "Google Drive",
    description: "criar um arquivo de texto",
    icon: "file",
    family: "output",
    type: "drive-action",
  },
  {
    title: "GitHub",
    description: "listar, criar, comentar ou fechar",
    icon: "github",
    family: "output",
    type: "github-action",
  },
  {
    title: "Aviso",
    description: "mostrar uma mensagem no Prumo",
    icon: "bell",
    family: "output",
    type: "notice-action",
  },
];
