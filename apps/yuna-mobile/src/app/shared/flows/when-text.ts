/* Quando um fluxo começa, numa frase curta. */

import type { FlowNode } from "trama-engine/editor";
import { entryOf } from "./catalog";

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export function whenText(start: FlowNode | undefined): string {
  if (!start) return "Ainda não começa sozinho";
  if (start.type !== "schedule-trigger") return entryOf(start)?.title ?? "";
  const { time, weekdays = [] } = start.settings;
  const days = weekdays.map((day) => WEEKDAYS[day]).join(", ");
  return `${days === "" ? "Todo dia" : `Toda ${days}`}, ${time}`;
}
