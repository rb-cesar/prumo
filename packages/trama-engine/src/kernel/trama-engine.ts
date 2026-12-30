import type { FlowSignal } from "../events/signal.ts";
import type { FlowData } from "../model/data.ts";
import {
  argumentNamesOf,
  diagramUpTo,
  type FlowProblemReason,
  problemOf,
  requireNode,
} from "../model/diagram.ts";
import type { Flow, FlowNode } from "../model/flow.ts";
import { type FlowRun, type FlowStep, newStep, statusOfRun } from "../model/run.ts";
import type { ActiveFlows } from "../ports/active-flows.ts";
import type { FlowTools } from "../ports/flow-tools.ts";
import type { RunStore } from "../ports/run-store.ts";
import type { BlockResult, BlockRun, FlowStart } from "./block.ts";
import { asksApproval, nextStepsOf } from "./progress.ts";
import { blockOf } from "./registry.ts";

/** Por que não dá para rodar na hora. `needs-event`: o Trigger só começa quando a coisa acontece. */
export type RunNowRefusal = FlowProblemReason | "needs-event" | "node-not-found";
export type RunNowOutcome =
  | { ok: true; startedCount: number }
  | { ok: false; reason: RunNowRefusal };

/** Por que um pedido sobre um passo é recusado. */
export type StepRefusal = "step-not-found" | "step-not-waiting";
export type StepOutcome = { ok: true } | { ok: false; reason: StepRefusal };

type RunBlock = (context: BlockRun<unknown>) => Promise<BlockResult>;
type StartBlock = (signal: FlowSignal, settings: unknown, activeSince: Date) => FlowStart | null;

type StartsNow = (settings: unknown, now: Date, timeZone?: string) => FlowData;

/**
 * O executor. Trabalha em dois tempos: `receive` transforma um sinal em execuções, e `advance` dá os
 * passos que já podem ser dados. Cada passo fica guardado antes de ser dado, então fechar o app no
 * meio só adia: na próxima vez, o motor continua de onde parou.
 */
export class TramaEngine {
  private readonly flows: ActiveFlows;
  private readonly runs: RunStore;
  private readonly tools: FlowTools;

  constructor({ flows, runs, tools }: { flows: ActiveFlows; runs: RunStore; tools: FlowTools }) {
    this.flows = flows;
    this.runs = runs;
    this.tools = tools;
  }

  /** Começa uma execução para cada entrada que responde ao sinal. Diz quantas são novas. */
  async receive(signal: FlowSignal): Promise<number> {
    let startedCount = 0;
    for (const flow of await this.flows.listActive()) {
      if (problemOf(flow.diagram) !== null) continue;
      for (const node of flow.diagram.nodes) {
        const start = this.startOf(flow, node, signal);
        if (start !== null && (await this.begin(flow, node, start))) startedCount += 1;
      }
    }
    return startedCount;
  }

  /**
   * A pessoa pediu para rodar: começa agora, ligado ou não. Com `untilNodeId`, roda só o que leva
   * até aquele bloco. Repetir o mesmo `requestId` não roda de novo. Quem chama roda `advance`.
   */
  async runNow(
    flow: Flow,
    { requestId, untilNodeId }: { requestId: string; untilNodeId?: string | undefined },
  ): Promise<RunNowOutcome> {
    const isPartial = untilNodeId !== undefined;
    if (isPartial && !flow.diagram.nodes.some((node) => node.id === untilNodeId)) {
      return { ok: false, reason: "node-not-found" };
    }
    const diagram = isPartial ? diagramUpTo(flow.diagram, untilNodeId) : flow.diagram;
    const problem = problemOf(diagram, { isPartial });
    if (problem !== null) return { ok: false, reason: problem.reason };
    let startedCount = 0;
    let startable = 0;
    for (const node of diagram.nodes) {
      const block = blockOf(node.type);
      if (block.family !== "input" || block.startsNow === undefined) continue;
      startable += 1;
      const startsNow = block.startsNow as StartsNow;
      const data = startsNow(node.settings, this.tools.now(), this.tools.timeZone);
      const start = { key: `now:${requestId}`, taskId: null, data };
      if (await this.begin({ ...flow, diagram }, node, start)) startedCount += 1;
    }
    return startable === 0 ? { ok: false, reason: "needs-event" } : { ok: true, startedCount };
  }

  /** Dá todos os passos que já podem ser dados. Diz quantos deu. */
  async advance(): Promise<number> {
    let takenCount = 0;
    for (;;) {
      const dueSteps = await this.runs.listDueSteps(this.tools.now());
      if (dueSteps.length === 0) return takenCount;
      for (const step of dueSteps) await this.take(step);
      takenCount += dueSteps.length;
    }
  }

  /** A pessoa deu o ok: o passo entra na fila. Quem chama roda `advance` em seguida. */
  approve(stepId: string): Promise<StepOutcome> {
    return this.release(stepId, { from: "needs-approval", to: "approved" });
  }

  refuse(stepId: string): Promise<StepOutcome> {
    return this.release(stepId, { from: "needs-approval", to: "refused" });
  }

  /** Tenta de novo só o passo que falhou; o que já foi feito não se repete. */
  retry(stepId: string): Promise<StepOutcome> {
    return this.release(stepId, { from: "failed", to: "approved" });
  }

  /** O fluxo foi desligado ou apagado: o que estava em andamento para onde está. */
  async cancelRunsOf(flowId: string): Promise<void> {
    for (const run of await this.runs.listUnfinishedRuns(flowId)) {
      for (const step of await this.runs.listSteps(run.id)) {
        const isUnfinished = ["pending", "approved", "waiting", "needs-approval"].includes(
          step.status,
        );
        if (isUnfinished) await this.runs.saveStep({ ...step, status: "cancelled" });
      }
      await this.updateStatus(run.id);
    }
  }

  private startOf(flow: Flow, node: FlowNode, signal: FlowSignal): FlowStart | null {
    const block = blockOf(node.type);
    if (block.family !== "input" || flow.activeSince === null) return null;
    return (block.start as StartBlock)(signal, node.settings, new Date(flow.activeSince));
  }

  private begin(flow: Flow, node: FlowNode, start: FlowStart): Promise<boolean> {
    const run: FlowRun = {
      id: `${flow.id}:${node.id}:${start.key}`,
      flowId: flow.id,
      flowName: flow.name,
      diagram: flow.diagram,
      taskId: start.taskId,
      status: "running",
      startedAt: this.tools.now().toISOString(),
    };
    return this.runs.begin(run, newStep(run.id, node.id, start.data));
  }

  private async take(step: FlowStep): Promise<void> {
    const run = await this.requireRun(step);
    const node = requireNode(run.diagram, step.nodeId);
    if (asksApproval(run, node) && step.status !== "approved") {
      await this.runs.saveStep({ ...step, status: "needs-approval" });
    } else {
      await this.settle(run, step, await this.runBlock(run, node, step));
    }
    await this.updateStatus(run.id);
  }

  /** Nada que um bloco faça de errado derruba o motor: vira um passo que falhou. */
  private async runBlock(run: FlowRun, node: FlowNode, step: FlowStep): Promise<BlockResult> {
    const block = blockOf(node.type);
    const work = block.family === "input" ? block.load : block.run;
    if (work === undefined) return { kind: "continue", port: "out", output: step.input };
    try {
      return await (work as RunBlock)({
        settings: node.settings,
        input: step.input,
        stepId: step.id,
        taskId: run.taskId,
        isResuming: step.status === "waiting",
        argumentNames: argumentNamesOf(run.diagram, node.id),
        tools: this.tools,
      });
    } catch (error) {
      console.error(error);
      return { kind: "fail", reason: "unexpected", detail: null };
    }
  }

  private async settle(run: FlowRun, step: FlowStep, result: BlockResult): Promise<void> {
    if (result.kind === "wait") {
      await this.runs.saveStep({
        ...step,
        status: "waiting",
        resumeAt: result.until.toISOString(),
      });
      return;
    }
    if (result.kind === "fail") {
      const { reason, detail } = result;
      await this.runs.saveStep({
        ...step,
        status: "failed",
        failure: reason,
        failureDetail: detail,
      });
      return;
    }
    const doneStep: FlowStep = {
      ...step,
      status: "done",
      output: result.output,
      port: result.port,
      failure: null,
      failureDetail: null,
    };
    await this.finish(run, doneStep);
  }

  /** Os próximos antes deste: se o app fechar aqui no meio, este se repete e nada se perde. */
  private async finish(run: FlowRun, finishedStep: FlowStep): Promise<void> {
    const steps = (await this.runs.listSteps(run.id)).map((step) =>
      step.id === finishedStep.id ? finishedStep : step,
    );
    await this.runs.addSteps(nextStepsOf(run, steps));
    await this.runs.saveStep(finishedStep);
  }

  private async release(
    stepId: string,
    { from, to }: { from: FlowStep["status"]; to: FlowStep["status"] },
  ): Promise<StepOutcome> {
    const step = await this.runs.findStep(stepId);
    if (step === null) return { ok: false, reason: "step-not-found" };
    if (step.status !== from) return { ok: false, reason: "step-not-waiting" };
    if (to === "refused") {
      // Recusar também libera quem esperava este caminho para se juntar a outro.
      await this.finish(await this.requireRun(step), { ...step, status: to });
    } else {
      await this.runs.saveStep({ ...step, status: to });
    }
    await this.updateStatus(step.runId);
    return { ok: true };
  }

  private async requireRun(step: FlowStep): Promise<FlowRun> {
    const run = await this.runs.findRun(step.runId);
    if (run === null) throw new Error(`O passo ${step.id} não tem execução.`);
    return run;
  }

  private async updateStatus(runId: string): Promise<void> {
    await this.runs.saveRunStatus(runId, statusOfRun(await this.runs.listSteps(runId)));
  }
}
