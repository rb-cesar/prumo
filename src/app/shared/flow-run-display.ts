/* Como uma execução aparece: a situação, o que ela fez e o que espera a pessoa. */

import type { ChipView } from "@/app/components/atoms/chip";
import type { IconName } from "@/app/components/atoms/icon";
import type { RecordedRun, RecordedStep } from "@/controllers/automation.controller";
import type { FlowData, FlowRunStatus, FlowStepFailure } from "@/controllers/flow.controller";
import { describeDay } from "@/helpers/day-labels";
import { localDayOf, localTimeOf } from "@/helpers/local-moment";
import { Money } from "@/helpers/money";
import { BLOCK_DISPLAYS } from "./flow-block-display";

export type FlowRunView = {
  id: string;
  flowName: string;
  /** O ícone do que começou a execução. */
  icon: IconName;
  timeText: string;
  chip: ChipView;
  detail: string;
  /** Os passos que dá para tentar de novo. */
  failedStepIds: string[];
};

export type ApprovalView = {
  stepId: string;
  flowName: string;
  icon: IconName;
  /** "Criar a tarefa “Comprar tinta”, com R$ 240,00 de despesa" */
  request: string;
  /** Quando a execução começou: "hoje, 9:05". */
  startedText: string;
};

const STATUS_CHIPS: Record<FlowRunStatus, ChipView> = {
  running: { text: "Rodando", tone: "steel" },
  waiting: { text: "Esperando", tone: "steel" },
  "needs-approval": { text: "Espera ok", tone: "near" },
  done: { text: "Feito", tone: "pos" },
  failed: { text: "Falhou", tone: "neg" },
  refused: { text: "Não feito", tone: null },
  cancelled: { text: "Parado", tone: null },
};

const FAILURE_TEXTS: Record<FlowStepFailure, string> = {
  "script-error": "O script deu erro.",
  "script-timeout": "O script demorou demais e foi parado.",
  "missing-title": "Não chegou nenhum nome para usar.",
  "missing-due-date": "Não chegou nenhum prazo para usar.",
  "invalid-data": "O valor que chegou não serve.",
  "task-not-found": "A tarefa não existe mais.",
  "notices-not-allowed": "O celular não deixou o Prumo avisar. Libere os avisos nos ajustes dele.",
  unexpected: "Algo deu errado neste passo.",
};

const quoted = (value: unknown) =>
  typeof value === "string" && value !== "" ? `“${value}”` : "sem nome";

function moneyText({ valor, tipo }: FlowData): string {
  return typeof valor === "number" && valor > 0 && typeof tipo === "string"
    ? `${Money.ofCents(Math.round(valor * 100)).format()} de ${tipo}`
    : "um valor que não serve";
}

/** O que a saída fez, com os dados que saíram dela. `null` nos outros blocos. */
function resultText({ step, node }: RecordedStep, today: string): string | null {
  const data = step.output;
  if (step.status !== "done" || data === null) return null;
  if (node.type === "create-task") return `Tarefa criada: ${data.titulo}.`;
  if (node.type === "change-due-date") {
    return `Prazo mudado para ${describeDay(String(data.prazo), today).toLowerCase()}.`;
  }
  return node.type === "notify" ? `Aviso: ${node.settings.text ?? data.titulo}.` : null;
}

const DUE_DATE_REQUESTS = {
  tomorrow: () => "amanhã",
  "in-one-week": () => "daqui a 1 semana",
  received: (data: FlowData, today: string) => describeDay(String(data.prazo), today).toLowerCase(),
};

/** O que a saída quer fazer se a pessoa deixar. */
function requestText({ step, node }: RecordedStep, today: string): string {
  const { input } = step;
  if (node.type === "create-task") {
    const { title, hasReceivedMoney } = node.settings;
    const task = `Criar a tarefa ${quoted(title ?? input.titulo)}`;
    return hasReceivedMoney ? `${task}, com ${moneyText(input)}` : task;
  }
  if (node.type === "change-due-date") {
    const wanted = DUE_DATE_REQUESTS[node.settings.change](input, today);
    return `Mudar o prazo de ${quoted(input.titulo)} para ${wanted}`;
  }
  if (node.type === "notify") return `Avisar: ${quoted(node.settings.text ?? input.titulo)}`;
  return BLOCK_DISPLAYS[node.type].title;
}

const awaitsApproval = ({ step }: RecordedStep) => step.status === "needs-approval";

function detailOf({ run, steps }: RecordedRun, today: string): string {
  const results = steps.flatMap((recorded) => resultText(recorded, today) ?? []);
  if (run.status === "failed") {
    const failures = steps.flatMap(({ step }) =>
      step.failure === null ? [] : [step.failureDetail ?? FAILURE_TEXTS[step.failure]],
    );
    return [...failures, ...results].join(" ");
  }
  if (run.status === "needs-approval") {
    return `${steps
      .filter(awaitsApproval)
      .map((step) => requestText(step, today))
      .join(". ")}?`;
  }
  if (run.status === "waiting") {
    const resumeAt = steps.find(({ step }) => step.status === "waiting")?.step.resumeAt;
    if (resumeAt == null) return "Continua mais tarde.";
    const day = describeDay(localDayOf(resumeAt), today).toLowerCase();
    return `Continua ${day}, às ${localTimeOf(resumeAt)}.`;
  }
  if (results.length > 0) return results.join(" ");
  if (run.status === "refused") return "Você preferiu não fazer.";
  if (run.status === "cancelled") return "O fluxo foi desligado antes do fim.";
  return run.status === "running" ? "Ainda em andamento." : "Não havia nada a fazer.";
}

function startIconOf({ steps }: RecordedRun): IconName {
  const first = steps[0];
  return first === undefined ? "flows" : BLOCK_DISPLAYS[first.node.type].icon;
}

export function flowRunView(recorded: RecordedRun, today: string): FlowRunView {
  const { run, steps } = recorded;
  return {
    id: run.id,
    flowName: run.flowName,
    icon: startIconOf(recorded),
    timeText: localTimeOf(run.startedAt),
    chip: STATUS_CHIPS[run.status],
    detail: detailOf(recorded, today),
    failedStepIds: steps.flatMap(({ step }) => (step.status === "failed" ? [step.id] : [])),
  };
}

/** Um pedido de ok por passo parado. */
export function approvalViews(recorded: RecordedRun, today: string): ApprovalView[] {
  const { run, steps } = recorded;
  const day = describeDay(localDayOf(run.startedAt), today).toLowerCase();
  return steps.filter(awaitsApproval).map((step) => ({
    stepId: step.step.id,
    flowName: run.flowName,
    icon: BLOCK_DISPLAYS[step.node.type].icon,
    request: requestText(step, today),
    startedText: `${day}, ${localTimeOf(run.startedAt)}`,
  }));
}

export type RunDay = { day: string; label: string; runs: FlowRunView[] };

/** As execuções separadas por dia, na ordem em que vieram. */
export function runDays(recordedRuns: readonly RecordedRun[], today: string): RunDay[] {
  const days: RunDay[] = [];
  for (const recorded of recordedRuns) {
    const day = localDayOf(recorded.run.startedAt);
    const last = days.at(-1);
    const view = flowRunView(recorded, today);
    if (last?.day === day) last.runs.push(view);
    else days.push({ day, label: describeDay(day, today), runs: [view] });
  }
  return days;
}
