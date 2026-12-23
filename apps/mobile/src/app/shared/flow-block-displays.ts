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
  "event-created": {
    title: "Evento criado",
    icon: "calendar",
    source: "Agenda",
    dataName: "o evento",
  },
  "event-changed": {
    title: "Evento mudou",
    icon: "calendar",
    source: "Agenda",
    dataName: "o evento",
  },
  "event-starting": {
    title: "Evento vai começar",
    icon: "clock",
    source: "Agenda",
    dataName: "o evento",
  },
  "create-event": { title: "Criar evento", icon: "calendar", source: "Agenda", dataName: null },
  "move-event": { title: "Mudar o evento", icon: "calendar", source: "Agenda", dataName: null },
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
