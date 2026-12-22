import type { FlowNode, FlowRun, FlowStep } from "trama-engine";
import {
  type FlowRunRepository,
  SqliteFlowRunRepository,
} from "../repositories/flow-run.repository";
import { ServiceBase } from "./_service.base";

/** Quantas execuções o histórico mostra. */
const RECENT_LIMIT = 50;

export type RecordedStep = { step: FlowStep; node: FlowNode };
/** Uma execução com os passos na ordem em que entraram na fila. */
export type RecordedRun = { run: FlowRun; steps: RecordedStep[] };

/** O que os fluxos fizeram e o que espera o ok da pessoa. Só lê. */
export class FlowHistoryService extends ServiceBase {
  private readonly flowRunRepository: FlowRunRepository;

  constructor(flowRunRepository: FlowRunRepository = new SqliteFlowRunRepository()) {
    super();
    this.flowRunRepository = flowRunRepository;
  }

  /** Da mais nova para a mais antiga. */
  async listRecent(): Promise<RecordedRun[]> {
    return this.withSteps(await this.flowRunRepository.listRecent(RECENT_LIMIT));
  }

  /** As que têm algum passo esperando o ok, por mais antigas que sejam. */
  async listAwaitingApproval(): Promise<RecordedRun[]> {
    return this.withSteps(await this.flowRunRepository.listAwaitingApproval());
  }

  private withSteps(runs: readonly FlowRun[]): Promise<RecordedRun[]> {
    return Promise.all(
      runs.map(async (run) => {
        const steps = await this.flowRunRepository.listSteps(run.id);
        return { run, steps: steps.flatMap((step) => this.recordedStep(run, step)) };
      }),
    );
  }

  private recordedStep(run: FlowRun, step: FlowStep): RecordedStep[] {
    const node = run.diagram.nodes.find((candidate) => candidate.id === step.nodeId);
    return node === undefined ? [] : [{ step, node }];
  }
}
