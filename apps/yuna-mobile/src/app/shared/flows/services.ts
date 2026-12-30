/* Os serviços que aparecem no "+", com o ícone de cada um. */

import type { IconName } from "@/app/components/atoms/icon";

export type ServiceId =
  | "trigger"
  | "calendar"
  | "sheets"
  | "drive"
  | "github"
  | "task"
  | "milestone"
  | "code";

export const SERVICES: Record<ServiceId, { name: string; icon: IconName }> = {
  trigger: { name: "Quando começa", icon: "zap" },
  calendar: { name: "Google Agenda", icon: "calendar" },
  sheets: { name: "Google Planilhas", icon: "grid" },
  drive: { name: "Google Drive", icon: "file-text" },
  github: { name: "GitHub", icon: "github" },
  task: { name: "Tarefa", icon: "check-square" },
  milestone: { name: "Milestone", icon: "flag" },
  code: { name: "Código", icon: "code" },
};
