/*
 * As portas são tudo o que o motor precisa do mundo de fora. O motor só conhece estes tipos; quem usa
 * o motor entrega as implementações (na API, banco, tarefas e avisos; nos testes, a memória). Aqui vão
 * juntas as que os blocos usam.
 */

import type { CalendarActions } from "./calendar.ts";
import type { EmailActions } from "./email.ts";
import type { GitHubActions } from "./github.ts";
import type { GoogleFileActions } from "./google-files.ts";
import type { MilestoneActions } from "./milestone-actions.ts";
import type { Notices } from "./notices.ts";
import type { ScriptSandbox } from "./script-sandbox.ts";
import type { TaskActions } from "./task-actions.ts";

/** O que os blocos podem usar para agir. */
export type FlowTools = {
  now(): Date;
  /** O fuso da pessoa; sem ele, vale o do aparelho. */
  timeZone?: string;
  tasks: TaskActions;
  milestones: MilestoneActions;
  notices: Notices;
  calendar: CalendarActions;
  github: GitHubActions;
  files: GoogleFileActions;
  email: EmailActions;
  scripts: ScriptSandbox;
};
