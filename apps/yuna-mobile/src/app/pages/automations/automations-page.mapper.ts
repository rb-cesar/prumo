/* O cartão de um fluxo: quando começa e como foi a última vez. */

import type { RecordedRun } from "@prumo/shared/schemas/flow.schema";
import type { Flow } from "trama-engine/editor";
import { entryOf } from "@/app/shared/flows/catalog";
import { orderedSteps } from "@/app/shared/flows/diagram-steps";

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function whenText(flow: Flow): string {
  const start = orderedSteps(flow.diagram).find((node) => entryOf(node)?.service === "trigger");
  if (!start) return "Ainda não começa sozinho";
  if (start.type !== "schedule-trigger") return entryOf(start)?.title ?? "";
  const { time, weekdays = [] } = start.settings;
  const days = weekdays.map((day) => WEEKDAYS[day]).join(", ");
  return `${days === "" ? "Todo dia" : `Toda ${days}`} às ${time}`;
}

const RESULTS: Record<string, string> = {
  running: "em andamento",
  waiting: "esperando a hora",
  "needs-approval": "esperando o seu ok",
  done: "deu certo",
  failed: "falhou",
  refused: "recusada",
  cancelled: "parada",
};

const two = (value: number) => String(value).padStart(2, "0");

function momentText(iso: string): string {
  const at = new Date(iso);
  const day = `${two(at.getDate())}/${two(at.getMonth() + 1)}`;
  return `${day} ${two(at.getHours())}:${two(at.getMinutes())}`;
}

function lastRunText(flowId: string, runs: RecordedRun[]): string {
  const last = runs.find(({ run }) => run.flowId === flowId);
  if (!last) return "Nunca rodou";
  return `Última vez ${momentText(last.run.startedAt)}, ${RESULTS[last.run.status]}`;
}

export type FlowCardView = {
  id: string;
  name: string;
  when: string;
  lastRun: string;
  isOn: boolean;
};

export const automationsPageMapper = {
  toViews: (flows: Flow[], runs: RecordedRun[]): FlowCardView[] =>
    flows.map((flow) => ({
      id: flow.id,
      name: flow.name,
      when: whenText(flow),
      lastRun: lastRunText(flow.id, runs),
      isOn: flow.activeSince !== null,
    })),
};
