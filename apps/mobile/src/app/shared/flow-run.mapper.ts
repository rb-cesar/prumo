/* Como uma execução aparece: a situação, o que ela fez e o que espera a pessoa. */

import { describeDay } from "@prumo/shared/helpers/day-labels";
import type { RecordedRun, RecordedStep } from "@prumo/shared/schemas/flow.schema";
import type { FlowRunStatus, FlowStepFailure } from "trama-engine/editor";
import type { ChipView } from "@/app/components/atoms/chip";
import type { IconName } from "@/app/components/atoms/icon";
import { localDayOf, localTimeOf } from "@/helpers/local-moment";
import { BLOCK_DISPLAYS } from "./flow-block-displays";
import { requestText, resultText } from "./flow-step-texts";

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
  "script-error": "O código deu erro.",
  "script-timeout": "O código demorou demais e foi parado.",
  "missing-title": "Não chegou nenhum nome para usar.",
  "missing-due-date": "Não chegou nenhum prazo para usar.",
  "invalid-data": "O valor que chegou não serve.",
  "task-not-found": "A tarefa não existe mais.",
  "output-mismatch": "O que o código entregou não bate com o combinado.",
  "event-not-found": "O evento não foi encontrado na agenda.",
  "calendar-not-connected": "A Google Agenda não está conectada.",
  "email-not-found": "O e-mail não foi encontrado.",
  "email-not-connected": "O Gmail não está conectado.",
  "email-not-allowed": "Falta liberar o Gmail: conecte o Google de novo.",
  "issue-not-found": "A issue não foi encontrada no repositório.",
  "github-not-connected": "O GitHub não está conectado.",
  "github-not-allowed": "A chave do GitHub não deixa escrever nesse repositório.",
  "spreadsheet-not-found": "A planilha não existe mais.",
  "files-not-connected": "A conta do Google não está conectada.",
  "files-not-allowed":
    "O Google não deixou mexer nos arquivos. Libere em Flow, aba Conexões, e confira se as APIs estão ativadas.",
  "task-without-money": "A tarefa não tem valor para mudar.",
  "notices-not-allowed": "O celular não deixou o Prumo avisar. Libere os avisos nos ajustes dele.",
  unexpected: "Algo deu errado neste passo.",
};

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

function toView(recorded: RecordedRun, today: string): FlowRunView {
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
function toApprovals(recorded: RecordedRun, today: string): ApprovalView[] {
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
function toDays(recordedRuns: readonly RecordedRun[], today: string): RunDay[] {
  const days: RunDay[] = [];
  for (const recorded of recordedRuns) {
    const day = localDayOf(recorded.run.startedAt);
    const last = days.at(-1);
    const view = toView(recorded, today);
    if (last?.day === day) last.runs.push(view);
    else days.push({ day, label: describeDay(day, today), runs: [view] });
  }
  return days;
}

export const flowRunMapper = { toView, toApprovals, toDays };
