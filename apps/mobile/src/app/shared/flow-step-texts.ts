/* O que uma saída fez e o que ela quer fazer, em palavras. */

import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { RecordedStep } from "@prumo/shared/schemas/flow.schema";
import type {
  CalendarActionSettings,
  FlowData,
  GitHubActionSettings,
  TaskActionSettings,
  TextSource,
} from "trama-engine/editor";
import { resolveText } from "trama-engine/editor";
import { BLOCK_DISPLAYS } from "./flow-block-displays";
import { repositoryName } from "./github-phrases";

const quoted = (value: unknown) =>
  typeof value === "string" && value !== "" ? `“${value}”` : "sem nome";

const dayText = (value: unknown, today: string) => describeDay(String(value), today).toLowerCase();

const moneyOf = (value: unknown) => Money.ofCents(Math.round(Number(value) * 100)).format();

const resolved = (source: TextSource | null, data: FlowData) => {
  if (source?.from === "template") return resolveText(source, data);
  return source?.from === "field" ? data[source.name] : source?.value;
};

function newTaskText(
  { title, amount, direction }: Pick<TaskActionSettings, "title" | "amount" | "direction">,
  data: FlowData,
): string {
  const task = `Criar a tarefa ${quoted(resolved(title, data))}`;
  if (amount === null) return task;
  const received = resolved(amount, data);
  if (received === null || received === undefined) return `${task}, sem valor`;
  const name = direction === "expense" ? "despesa" : "receita";
  return typeof received === "number" && received > 0
    ? `${task}, com ${moneyOf(received)} de ${name}`
    : `${task}, com um valor que não serve`;
}

function rowsText(count: number): string {
  if (count === 0) return "Nenhuma linha para pôr";
  return count === 1 ? "1 linha adicionada" : `${count} linhas adicionadas`;
}

function gitHubResultText({ operation }: GitHubActionSettings, data: FlowData): string {
  const issue = `issue #${data.numero}`;
  if (operation === "create") return `Issue #${data.numero} criada: ${data.titulo}.`;
  return operation === "comment" ? `Comentário feito na ${issue}.` : `A ${issue} foi fechada.`;
}

/** O que a Action fez, com os dados que saíram dela. `null` nos outros blocos. */
export function resultText({ step, node }: RecordedStep, today: string): string | null {
  const data = step.output;
  if (step.status !== "done" || data === null) return null;
  if (node.type === "milestone-action") return `Tarefa criada: ${data.titulo}.`;
  if (node.type === "task-action") {
    if (node.settings.operation === "create") return `Tarefa criada: ${data.titulo}.`;
    if (node.settings.operation === "complete") return "Tarefa concluída.";
    return node.settings.operation === "change-due-date"
      ? `Prazo mudado para ${dayText(data.prazo, today)}.`
      : `Valor mudado para ${moneyOf(data.valor)}.`;
  }
  if (node.type === "calendar-action") {
    const verb = node.settings.operation === "create" ? "criado" : "mudado";
    return data.titulo ? `Evento ${verb}: ${data.titulo}.` : `Evento ${verb}.`;
  }
  if (node.type === "github-action") return gitHubResultText(node.settings, data);
  if (node.type === "sheets-action") {
    return node.settings.operation === "create"
      ? `Planilha criada: ${data.planilha}.`
      : node.settings.operation === "add-row"
        ? `Linha adicionada em ${data.planilha}.`
        : `${rowsText(Number(data.linhas_adicionadas))} em ${data.planilha}.`;
  }
  if (node.type === "drive-action") return `Arquivo criado no Drive: ${data.arquivo}.`;
  return node.type === "notice-action" ? `Aviso: ${resolved(node.settings.message, data)}.` : null;
}

function taskRequestText(settings: TaskActionSettings, data: FlowData, today: string): string {
  const { operation, value } = settings;
  if (operation === "create") return newTaskText(settings, data);
  const name = quoted(data.titulo);
  if (operation === "complete") return `Concluir ${name}`;
  const received = resolved(value, data);
  return operation === "change-due-date"
    ? `Mudar o prazo de ${name} para ${dayText(received, today)}`
    : `Mudar o valor de ${name} para ${moneyOf(received)}`;
}

function calendarRequestText({ operation, title }: CalendarActionSettings, data: FlowData): string {
  const written = title?.from === "field" ? data[title.name] : title?.value;
  if (operation === "create") return `Criar o evento ${quoted(written)}`;
  return `Mudar o evento ${quoted(written ?? data.titulo)}`;
}

function gitHubRequestText(settings: GitHubActionSettings, data: FlowData): string {
  const { operation, repository, title, text, issue } = settings;
  const where = `em ${repositoryName(repository)}`;
  if (operation === "create") return `Criar a issue ${quoted(resolved(title, data))} ${where}`;
  const number = `#${resolved(issue, data)}`;
  if (operation === "close") return `Fechar a issue ${number} ${where}`;
  return `Comentar ${quoted(resolved(text, data))} na issue ${number} ${where}`;
}

/** O que a Action quer fazer se a pessoa deixar. */
export function requestText({ step, node }: RecordedStep, today: string): string {
  const { input } = step;
  if (node.type === "milestone-action") return newTaskText(node.settings, input);
  if (node.type === "task-action") return taskRequestText(node.settings, input, today);
  if (node.type === "github-action") return gitHubRequestText(node.settings, input);
  if (node.type === "calendar-action") return calendarRequestText(node.settings, input);
  if (node.type === "sheets-action") {
    const { operation, name, spreadsheet, list } = node.settings;
    if (operation === "add-rows") {
      const items = list === null ? [] : input[list];
      const count = Array.isArray(items) ? items.length : 0;
      return `Pôr ${count === 1 ? "1 linha" : `${count} linhas`} na planilha ${quoted(spreadsheet?.name)}`;
    }
    return operation === "create"
      ? `Criar a planilha ${quoted(resolved(name, input))}`
      : `Pôr uma linha na planilha ${quoted(spreadsheet?.name)}`;
  }
  if (node.type === "drive-action") {
    return `Criar o arquivo ${quoted(resolved(node.settings.name, input))} no Drive`;
  }
  if (node.type === "notice-action") {
    return `Avisar: ${quoted(resolved(node.settings.message, input))}`;
  }
  return BLOCK_DISPLAYS[node.type].title;
}
