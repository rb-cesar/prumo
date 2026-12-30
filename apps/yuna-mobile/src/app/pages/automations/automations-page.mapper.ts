/* O cartão de um fluxo: quando começa e como foi a última vez. */

import type { RecordedRun } from "@prumo/shared/schemas/flow.schema";
import type { Flow } from "trama-engine/editor";
import { entryOf } from "@/app/shared/flows/catalog";
import { orderedSteps } from "@/app/shared/flows/diagram-steps";
import { whenText } from "@/app/shared/flows/when-text";

const RESULTS: Record<string, string> = {
  running: "em andamento",
  waiting: "esperando a hora",
  "needs-approval": "esperando o seu ok",
  done: "deu certo",
  failed: "falhou",
  refused: "recusada",
  cancelled: "parada",
};

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const two = (value: number) => String(value).padStart(2, "0");

function momentText(iso: string): string {
  const at = new Date(iso);
  const day = `${at.getDate()} ${MONTHS[at.getMonth()]}`;
  return `${day}, às ${two(at.getHours())}:${two(at.getMinutes())}`;
}

/** Quando rodou; o resultado só aparece quando não deu certo. */
function lastRunText({ run }: RecordedRun): string {
  const result = run.status === "done" ? "" : `, ${RESULTS[run.status]}`;
  return `Rodou ${momentText(run.startedAt)}${result}`;
}

export type FlowCardView = {
  id: string;
  name: string;
  when: string;
  lastRun: string;
  hasRun: boolean;
  isOn: boolean;
};

export const automationsPageMapper = {
  toViews: (flows: Flow[], runs: RecordedRun[]): FlowCardView[] =>
    flows.map((flow) => {
      const last = runs.find(({ run }) => run.flowId === flow.id);
      const start = orderedSteps(flow.diagram).find((node) => entryOf(node)?.service === "trigger");
      return {
        id: flow.id,
        name: flow.name,
        when: whenText(start),
        lastRun: last ? lastRunText(last) : "Ainda não rodou",
        hasRun: last !== undefined,
        isOn: flow.activeSince !== null,
      };
    }),
};
