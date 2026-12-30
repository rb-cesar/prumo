/* Os serviços que aparecem no "+", com o desenho e a cor de cada um. */

import type { FlowAction, FlowNodeType } from "trama-engine/editor";
import { colors } from "@/app/styles/tokens";

export type ServiceId =
  | "trigger"
  | "calendar"
  | "sheets"
  | "drive"
  | "github"
  | "gmail"
  | "task"
  | "milestone"
  | "code"
  | "condition";

type Service = { name: string; hint: string; color: string; path: string };

export const SERVICES: Record<ServiceId, Service> = {
  trigger: {
    name: "Quando começa",
    hint: "",
    color: "#E8C677",
    path: "M13 3L5 14h6l-1 7 8-11h-6z",
  },
  calendar: {
    name: "Google Agenda",
    hint: "Eventos",
    color: "#6FA8FF",
    path: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M9 15h2",
  },
  sheets: {
    name: "Google Planilhas",
    hint: "Linhas",
    color: "#5FD08A",
    path: "M5 4h14v16H5zM5 9h14M5 14h14M10 9v11",
  },
  drive: {
    name: "Google Drive",
    hint: "Arquivos",
    color: "#F0A95C",
    path: "M9 4h6l6 11-3 5H6l-3-5zM9 4l6 11M3 15h12",
  },
  github: {
    name: "GitHub",
    hint: "Issues e PRs",
    color: "#C9B8FF",
    path: "M7 4a2 2 0 1 0 .01 0M7 16a2 2 0 1 0 .01 0M17 16a2 2 0 1 0 .01 0M7 8v8M12 6h3a2 2 0 0 1 2 2v8M14 4l-2 2 2 2",
  },
  gmail: {
    name: "Gmail",
    hint: "E-mails",
    color: "#F28B82",
    path: "M4 6h16v12H4zM4 7l8 6 8-6",
  },
  task: {
    name: "Tarefa",
    hint: "Tarefas e valores",
    color: colors.accent,
    path: "M12 3a9 9 0 1 0 .01 0M8 12l3 3 5-6",
  },
  milestone: {
    name: "Milestone",
    hint: "Grupos de tarefas",
    color: colors.accent,
    path: "M6 21V4M6 4h11l-2 4 2 4H6",
  },
  code: {
    name: "Código",
    hint: "Trata o dado com JavaScript",
    color: "#8B93FF",
    path: "M9 7l-5 5 5 5M15 7l5 5-5 5",
  },
  condition: {
    name: "Se",
    hint: "Separa em dois caminhos",
    color: "#FF9D8A",
    path: "M4 12h5l6-6h5M9 12l6 6h5M17 3l3 3-3 3M17 15l3 3-3 3",
  },
};

/** O desenho de cada começo; o que não estiver aqui usa o raio. */
export const TRIGGER_LOOKS: Record<string, { hint: string; color: string; path: string }> = {
  "manual-trigger": { hint: "Você executa na hora", color: "#E8C677", path: "M7 4l13 8-13 8z" },
  "schedule-trigger": {
    hint: "Todo dia ou em dias da semana",
    color: "#E8C677",
    path: "M12 3a9 9 0 1 0 .01 0M12 7v5l3 2",
  },
  "task-trigger": { hint: "Tarefas do app", color: colors.accent, path: SERVICES.task.path },
  "milestone-trigger": {
    hint: "Grupos de tarefas",
    color: colors.accent,
    path: SERVICES.milestone.path,
  },
  "calendar-trigger": {
    hint: "Google Agenda",
    color: "#6FA8FF",
    path: SERVICES.calendar.path,
  },
  "github-trigger": { hint: "Issues e PRs", color: "#C9B8FF", path: SERVICES.github.path },
  "gmail-trigger": { hint: "Gmail", color: "#F28B82", path: SERVICES.gmail.path },
};

const SERVICE_OF: Partial<Record<FlowNodeType, ServiceId>> = {
  "calendar-action": "calendar",
  "sheets-action": "sheets",
  "drive-action": "drive",
  "github-action": "github",
  "gmail-action": "gmail",
  "task-action": "task",
  "milestone-action": "milestone",
  node: "code",
  condition: "condition",
};

export const serviceOf = ({ family, type }: FlowAction): ServiceId =>
  family === "input" ? "trigger" : (SERVICE_OF[type] ?? "code");

/** O desenho, a cor e a frase de uma ação: os começos têm cada um os seus. */
export function lookOf(action: FlowAction) {
  const id = serviceOf(action);
  if (id !== "trigger") return SERVICES[id];
  return { ...SERVICES.trigger, ...TRIGGER_LOOKS[action.type] };
}

/** As ações de um grupo, na ordem em que o "+" as mostra. */
export function inPickerOrder(actions: readonly FlowAction[], kind: "trigger" | "action") {
  const triggers = Object.keys(TRIGGER_LOOKS);
  const services = Object.keys(SERVICES);
  const rank = (action: FlowAction) =>
    kind === "trigger" ? triggers.indexOf(action.type) : services.indexOf(serviceOf(action));
  return actions
    .filter((action) => (action.family === "input") === (kind === "trigger"))
    .sort((one, other) => rank(one) - rank(other));
}
