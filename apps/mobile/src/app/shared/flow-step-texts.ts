/* O que uma saída fez e o que ela quer fazer, em palavras. */

import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { RecordedStep } from "@prumo/shared/schemas/flow.schema";
import type { FlowData } from "trama-engine/editor";
import { BLOCK_DISPLAYS } from "./flow-block-displays";

const quoted = (value: unknown) =>
  typeof value === "string" && value !== "" ? `“${value}”` : "sem nome";

function moneyText({ valor, tipo }: FlowData): string {
  if (valor === null || valor === undefined) return "sem valor";
  return typeof valor === "number" && valor > 0 && typeof tipo === "string"
    ? `com ${Money.ofCents(Math.round(valor * 100)).format()} de ${tipo}`
    : "com um valor que não serve";
}

/** O que a saída fez, com os dados que saíram dela. `null` nos outros blocos. */
export function resultText({ step, node }: RecordedStep, today: string): string | null {
  const data = step.output;
  if (step.status !== "done" || data === null) return null;
  if (node.type === "create-task") return `Tarefa criada: ${data.titulo}.`;
  if (node.type === "change-due-date") {
    return `Prazo mudado para ${describeDay(String(data.prazo), today).toLowerCase()}.`;
  }
  if (node.type === "create-event") return `Evento marcado: ${data.titulo}.`;
  if (node.type === "move-event") {
    return `Evento remarcado para ${describeDay(String(data.prazo), today).toLowerCase()}.`;
  }
  return node.type === "notify" ? `Aviso: ${node.settings.text ?? data.titulo}.` : null;
}

const DUE_DATE_REQUESTS = {
  tomorrow: () => "amanhã",
  "in-one-week": () => "daqui a 1 semana",
  received: (data: FlowData, today: string) => describeDay(String(data.prazo), today).toLowerCase(),
};

/** O que a saída quer fazer se a pessoa deixar. */
export function requestText({ step, node }: RecordedStep, today: string): string {
  const { input } = step;
  if (node.type === "create-task") {
    const { title, hasReceivedMoney } = node.settings;
    const task = `Criar a tarefa ${quoted(title ?? input.titulo)}`;
    return hasReceivedMoney ? `${task}, ${moneyText(input)}` : task;
  }
  if (node.type === "change-due-date") {
    const wanted = DUE_DATE_REQUESTS[node.settings.change](input, today);
    return `Mudar o prazo de ${quoted(input.titulo)} para ${wanted}`;
  }
  if (node.type === "create-event") {
    return `Marcar o evento ${quoted(node.settings.title ?? input.titulo)}`;
  }
  if (node.type === "move-event") {
    const wanted = DUE_DATE_REQUESTS[node.settings.change](input, today);
    return `Remarcar o evento ${quoted(input.titulo)} para ${wanted}`;
  }
  if (node.type === "notify") return `Avisar: ${quoted(node.settings.text ?? input.titulo)}`;
  return BLOCK_DISPLAYS[node.type].title;
}
