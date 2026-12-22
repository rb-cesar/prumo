import { type Flow, type FlowDiagram, flowSchema, problemOf } from "trama-engine";
import { NotFoundError, ValidationError } from "../helpers/application-error";
import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import { type FlowRepository, SqliteFlowRepository } from "../repositories/flow.repository";
import { ServiceBase } from "./_service.base";

/** Quem sabe parar o que um fluxo deixou em andamento. */
export type FlowRunCanceller = { cancelRunsOf(flowId: string): Promise<void> };

/** Os fluxos guardados e o que se faz com eles: criar, mudar, ligar, desligar e apagar. */
export class FlowService extends ServiceBase {
  private readonly canceller: FlowRunCanceller;
  private readonly flowRepository: FlowRepository;
  private readonly clock: Clock;

  constructor(
    canceller: FlowRunCanceller,
    flowRepository: FlowRepository = new SqliteFlowRepository(),
    clock: Clock = new SystemClock(),
  ) {
    super();
    this.canceller = canceller;
    this.flowRepository = flowRepository;
    this.clock = clock;
  }

  list(): Promise<Flow[]> {
    return this.flowRepository.list();
  }

  /** Nasce vazio e desligado. */
  async create({ id, name }: { id: string; name: string }): Promise<void> {
    const flow = { id, name, diagram: { nodes: [], edges: [] }, activeSince: null };
    await this.flowRepository.save(this.parse(flowSchema, flow));
  }

  async rename(flowId: string, name: string): Promise<void> {
    const flow = await this.require(flowId);
    await this.flowRepository.save(this.parse(flowSchema, { ...flow, name }));
  }

  /**
   * Guarda o diagrama. Um fluxo ligado passa a observar de agora: mudar o horário para um que já
   * passou não dispara na hora.
   */
  async saveDiagram(flowId: string, diagram: FlowDiagram): Promise<void> {
    const flow = await this.require(flowId);
    const activeSince = flow.activeSince === null ? null : this.now();
    await this.flowRepository.save(this.parse(flowSchema, { ...flow, diagram, activeSince }));
  }

  async turnOn(flowId: string): Promise<void> {
    const flow = await this.require(flowId);
    const problem = problemOf(flow.diagram);
    if (problem !== null) throw new ValidationError(problem.reason);
    await this.flowRepository.save({ ...flow, activeSince: this.now() });
  }

  /** Desligar também para o que estava esperando. */
  async turnOff(flowId: string): Promise<void> {
    await this.flowRepository.save({ ...(await this.require(flowId)), activeSince: null });
    await this.canceller.cancelRunsOf(flowId);
  }

  async remove(flowId: string): Promise<void> {
    await this.flowRepository.remove(flowId);
    await this.canceller.cancelRunsOf(flowId);
  }

  private now(): string {
    return this.clock.now().toISOString();
  }

  private async require(flowId: string): Promise<Flow> {
    const flow = await this.flowRepository.find(flowId);
    if (flow === null) throw new NotFoundError("flow-not-found");
    return flow;
  }
}
