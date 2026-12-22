import type {
  FlowRunListResponse,
  RecordedRun,
  RecordedStep,
} from "@prumo/shared/schemas/flow.schema";
import type { FlowRun, FlowStep } from "trama-engine";
import type { Clock } from "../infra/clock.ts";
import type { FlowRunRepository } from "../repositories/flow-run.repository.ts";

/** Quantas execuções o histórico mostra. */
const RECENT_LIMIT = 50;

/** O que os fluxos fizeram e o que espera o ok da pessoa. Só lê. */
export class FlowHistoryService {
  private readonly flowRunRepository: FlowRunRepository;
  private readonly clock: Clock;

  constructor(flowRunRepository: FlowRunRepository, clock: Clock) {
    this.flowRunRepository = flowRunRepository;
    this.clock = clock;
  }

  async list(): Promise<FlowRunListResponse> {
    const [recent, awaiting] = await Promise.all([
      this.flowRunRepository.listRecent(RECENT_LIMIT),
      this.flowRunRepository.listAwaitingApproval(),
    ]);
    const runIds = new Set([...recent, ...awaiting].map((run) => run.id));
    const steps = await this.flowRunRepository.listStepsOf([...runIds]);
    const recorded = (run: FlowRun) =>
      this.recordedRun(
        run,
        steps.filter((step) => step.runId === run.id),
      );
    return {
      today: this.clock.today(),
      recentRuns: recent.map(recorded),
      runsAwaitingApproval: awaiting.map(recorded),
    };
  }

  private recordedRun(run: FlowRun, steps: readonly FlowStep[]): RecordedRun {
    return { run, steps: steps.flatMap((step) => this.recordedStep(run, step)) };
  }

  private recordedStep(run: FlowRun, step: FlowStep): RecordedStep[] {
    const node = run.diagram.nodes.find((candidate) => candidate.id === step.nodeId);
    return node === undefined ? [] : [{ step, node }];
  }
}
