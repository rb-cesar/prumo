/*
 * O que se pode pôr num fluxo. Cada entrada é um bloco do motor com os ajustes de partida: na tela
 * a ação já vem escolhida, sem "recurso" nem "operação".
 */

import type { FlowNode, FlowNodeType } from "trama-engine/editor";
import { SERVICES, type ServiceId, TRIGGER_LOOKS } from "./services";

type Settings = Record<string, unknown>;

export type CatalogEntry = {
  id: string;
  service: ServiceId;
  title: string;
  type: FlowNodeType;
  /** O que distingue esta entrada de outras do mesmo bloco, e os valores de partida. */
  settings: Settings;
  /** Se nasce pedindo o ok: o que muda ou apaga lá fora. */
  asksFirst: boolean;
  /** O ajuste que recebe a lista para agir item por item; `null` se a ação não é por item. */
  listKey: "list" | "each" | null;
  /** Campos que já saem preenchidos quando o dado está chegando: ajuste → nome do dado. */
  fills: Record<string, string>;
};

type Extras = Partial<Pick<CatalogEntry, "settings" | "asksFirst" | "listKey" | "fills">>;

function entry(
  service: ServiceId,
  type: FlowNodeType,
  id: string,
  title: string,
  extras: Extras = {},
): CatalogEntry {
  const { settings = { operation: id }, asksFirst = true, listKey = "list", fills = {} } = extras;
  return { id: `${type}:${id}`, service, title, type, settings, asksFirst, listKey, fills };
}

const READ = { asksFirst: false, listKey: null } as const;

const task = (id: string, title: string, extras?: Extras) =>
  entry("task", "task-action", id, title, extras);
const onTask = { fills: { target: "id" } };

const milestone = (id: string, title: string, extras?: Extras) =>
  entry("milestone", "milestone-action", id, title, extras);
const onMilestone = { fills: { idField: "id" } };

const calendar = (id: string, title: string, extras?: Extras) =>
  entry("calendar", "calendar-action", id, title, extras);
const onEvent = { fills: { event: "evento" } };

const sheets = (id: string, title: string, extras?: Extras) =>
  entry("sheets", "sheets-action", id, title, extras);
const onRow = { fills: { row: "linha" }, listKey: "each" } as const;

const drive = (id: string, title: string, extras?: Extras) =>
  entry("drive", "drive-action", id, title, extras);
const onFile = { fills: { file: "arquivo_id" } };

const gitHub = (id: string, title: string, extras?: Extras) =>
  entry("github", "github-action", id, title, extras);
const onIssue = { fills: { issue: "numero" } };

export const ACTIONS: readonly CatalogEntry[] = [
  calendar("list", "Buscar eventos", { ...READ, settings: { operation: "list", days: 7 } }),
  calendar("get", "Ver um evento", { ...onEvent, asksFirst: false }),
  calendar("create", "Criar evento"),
  calendar("change", "Mudar evento", onEvent),
  calendar("delete", "Apagar evento", onEvent),
  sheets("read-rows", "Buscar linhas", READ),
  sheets("create", "Criar planilha", { listKey: null }),
  sheets("add-row", "Adicionar linha", { listKey: "each" }),
  sheets("add-rows", "Adicionar várias linhas", { listKey: "list" }),
  sheets("change-row", "Mudar linha", onRow),
  sheets("delete-row", "Apagar linha", onRow),
  sheets("delete", "Apagar planilha", { listKey: null }),
  drive("list", "Buscar arquivos", READ),
  drive("read", "Ler arquivo", { ...onFile, asksFirst: false }),
  drive("create", "Criar arquivo"),
  drive("change", "Mudar arquivo", onFile),
  drive("delete", "Apagar arquivo", onFile),
  gitHub("list-issues", "Buscar issues", READ),
  gitHub("list-pulls", "Buscar pull requests", READ),
  gitHub("get", "Ver uma issue", { ...onIssue, asksFirst: false }),
  gitHub("create", "Criar issue"),
  gitHub("comment", "Comentar na issue", onIssue),
  gitHub("change", "Mudar issue", onIssue),
  gitHub("close", "Fechar issue", onIssue),
  gitHub("reopen", "Reabrir issue", onIssue),
  task("list", "Buscar tarefas", {
    ...READ,
    settings: {
      operation: "list",
      filter: { situation: "open", money: "any", milestoneId: null },
    },
  }),
  task("create", "Criar tarefa"),
  task("complete", "Concluir tarefa", onTask),
  task("reopen", "Reabrir tarefa", onTask),
  task("change-title", "Mudar o nome da tarefa", onTask),
  task("change-due-date", "Mudar o prazo da tarefa", onTask),
  task("change-amount", "Mudar o valor da tarefa", onTask),
  task("delete", "Apagar tarefa", onTask),
  milestone("list", "Buscar milestones", { ...READ, settings: { operation: "list" } }),
  milestone("create", "Criar milestone"),
  milestone("create-task", "Criar tarefa num milestone"),
  milestone("change", "Mudar milestone", onMilestone),
  milestone("close", "Fechar milestone", onMilestone),
  milestone("reopen", "Reabrir milestone", onMilestone),
  milestone("delete", "Apagar milestone", onMilestone),
  entry("code", "node", "code", "Código", { settings: {}, asksFirst: false }),
  entry("condition", "condition", "condition", "Se", {
    settings: {},
    asksFirst: false,
    listKey: null,
  }),
];

const trigger = (type: FlowNodeType, title: string) =>
  entry("trigger", type, "start", title, {
    settings: {},
    asksFirst: false,
    listKey: null,
  });

export const TRIGGERS: readonly CatalogEntry[] = [
  trigger("manual-trigger", "Quando eu tocar"),
  trigger("schedule-trigger", "Em um horário"),
  trigger("task-trigger", "Quando uma tarefa mudar"),
  trigger("milestone-trigger", "Quando um milestone andar"),
  trigger("calendar-trigger", "Quando algo acontecer na agenda"),
  trigger("github-trigger", "Quando algo acontecer no GitHub"),
];

const operationOf = (node: FlowNode): string =>
  (node.settings as { operation?: string | null }).operation ??
  // Os blocos salvos antes destas operações não as dizem.
  (node.type === "drive-action" ? "create" : "create-task");

/** A entrada de um bloco já posto; `null` para um bloco que este app não monta. */
export function entryOf(node: FlowNode): CatalogEntry | null {
  if (node.type === "node" || node.type === "condition") {
    return ACTIONS.find((item) => item.type === node.type) ?? null;
  }
  const trigger = TRIGGERS.find((item) => item.type === node.type);
  if (trigger) return trigger;
  return ACTIONS.find((item) => item.id === `${node.type}:${operationOf(node)}`) ?? null;
}

/** O desenho, a cor e a frase de uma entrada: os começos têm cada um os seus. */
export function lookOf(entry: CatalogEntry) {
  const service = SERVICES[entry.service];
  if (entry.service !== "trigger") return service;
  return { ...service, ...TRIGGER_LOOKS[entry.type] };
}
