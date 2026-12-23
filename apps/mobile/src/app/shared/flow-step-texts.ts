/* O que uma saída fez e o que ela quer fazer, em palavras. */

import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { RecordedStep } from "@prumo/shared/schemas/flow.schema";
import type { CalendarActionSettings, FlowData, TaskActionSettings } from "trama-engine/editor";
import { BLOCK_DISPLAYS } from "./flow-block-displays";

const quoted = (value: unknown) =>
  typeof value === "string" && value !== "" ? `“${value}”` : "sem nome";

function moneyText({ valor, tipo }: FlowData): string {
  if (valor === null || valor === undefined) return "sem valor";
  return typeof valor === "number" && valor > 0 && typeof tipo === "string"
    ? `com ${Money.ofCents(Math.round(valor * 100)).format()} de ${tipo}`
    : "com um valor que não serve";
}

const dayText = (value: unknown, today: string) => describeDay(String(value), today).toLowerCase();

const moneyOf = (value: unknown) => Money.ofCents(Math.round(Number(value) * 100)).format();

/** O que a Action fez, com os dados que saíram dela. `null` nos outros blocos. */
export function resultText({ step, node }: RecordedStep, today: string): string | null {
  const data = step.output;
  if (step.status !== "done" || data === null) return null;
  if (node.type === "create-task") return `Tarefa criada: ${data.titulo}.`;
  if (node.type === "task-action") {
    if (node.settings.operation === "complete") return "Tarefa concluída.";
    return node.settings.operation === "change-due-date"
      ? `Prazo mudado para ${dayText(data.prazo, today)}.`
      : `Valor mudado para ${moneyOf(data.valor)}.`;
  }
  if (node.type === "calendar-action") {
    const verb = node.settings.operation === "create" ? "criado" : "mudado";
    return data.titulo ? `Evento ${verb}: ${data.titulo}.` : `Evento ${verb}.`;
  }
  return node.type === "notify" ? `Aviso: ${node.settings.text ?? data.titulo}.` : null;
}

function taskRequestText(
  { operation, value }: TaskActionSettings,
  data: FlowData,
  today: string,
): string {
  const name = quoted(data.titulo);
  if (operation === "complete") return `Concluir ${name}`;
  const received = value?.from === "field" ? data[value.name] : value?.value;
  return operation === "change-due-date"
    ? `Mudar o prazo de ${name} para ${dayText(received, today)}`
    : `Mudar o valor de ${name} para ${moneyOf(received)}`;
}

function calendarRequestText({ operation, title }: CalendarActionSettings, data: FlowData): string {
  const written = title?.from === "field" ? data[title.name] : title?.value;
  if (operation === "create") return `Criar o evento ${quoted(written)}`;
  return `Mudar o evento ${quoted(written ?? data.titulo)}`;
}

/** O que a Action quer fazer se a pessoa deixar. */
export function requestText({ step, node }: RecordedStep, today: string): string {
  const { input } = step;
  if (node.type === "create-task") {
    const { title, hasReceivedMoney } = node.settings;
    const task = `Criar a tarefa ${quoted(title ?? input.titulo)}`;
    return hasReceivedMoney ? `${task}, ${moneyText(input)}` : task;
  }
  if (node.type === "task-action") return taskRequestText(node.settings, input, today);
  if (node.type === "calendar-action") return calendarRequestText(node.settings, input);
  if (node.type === "notify") return `Avisar: ${quoted(node.settings.text ?? input.titulo)}`;
  return BLOCK_DISPLAYS[node.type].title;
}
