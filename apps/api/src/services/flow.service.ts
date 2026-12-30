import type {
  CreateFlowRequest,
  EditFlowRequest,
  FlowListResponse,
  FlowRefusal,
  RehearseFlowResponse,
} from "@prumo/shared/schemas/flow.schema";
import {
  type Flow,
  type FlowDiagram,
  type FlowTools,
  problemOf,
  rehearse,
  type ScriptSandbox,
} from "trama-engine";
import { NotFoundError, ValidationError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import type { FlowRepository } from "../repositories/flow.repository.ts";

/** Quem sabe parar o que um fluxo deixou em andamento. */
export type FlowRunCanceller = { cancelRunsOf(flowId: string): Promise<void> };

/** Os fluxos guardados e o que se faz com eles: criar, mudar, ensaiar, ligar, desligar e apagar. */
export class FlowService {
  private readonly flowRepository: FlowRepository;
  private readonly canceller: FlowRunCanceller;
  private readonly scripts: ScriptSandbox;
  private readonly clock: Clock;
  /** `null`: o teste não lê nada de verdade. */
  private readonly tools: FlowTools | null;

  constructor(
    flowRepository: FlowRepository,
    canceller: FlowRunCanceller,
    scripts: ScriptSandbox,
    clock: Clock,
    tools: FlowTools | null = null,
  ) {
    this.flowRepository = flowRepository;
    this.canceller = canceller;
    this.scripts = scripts;
    this.clock = clock;
    this.tools = tools;
  }

  async list(): Promise<FlowListResponse> {
    return { flows: await this.flowRepository.list() };
  }

  /** Nasce desligado, vazio ou com o diagrama já montado. Repetir o pedido não cria outro. */
  create(
    { id, name }: CreateFlowRequest,
    diagram: FlowDiagram = { nodes: [], edges: [] },
  ): Promise<void> {
    return this.flowRepository.add({ id, name, diagram, activeSince: null });
  }

  /**
   * Muda o nome ou o diagrama. Quando o diagrama de um fluxo ligado muda, ele passa a observar de
   * agora: trocar o horário para um que já passou não dispara na hora.
   */
  async edit(flowId: string, request: EditFlowRequest): Promise<void> {
    const flow = await this.require(flowId);
    const { name = flow.name, diagram = flow.diagram } = request;
    const hasNewDiagram = JSON.stringify(diagram) !== JSON.stringify(flow.diagram);
    if (name === flow.name && !hasNewDiagram) return;
    const activeSince = flow.activeSince !== null && hasNewDiagram ? this.now() : flow.activeSince;
    await this.flowRepository.save({ ...flow, name, diagram, activeSince });
  }

  /** Testa o fluxo: roda o código e as leituras. Nada do que mudaria alguma coisa é feito. */
  rehearse(diagram: FlowDiagram): Promise<RehearseFlowResponse> {
    return rehearse(diagram, this.scripts, this.tools);
  }

  async turnOn(flowId: string): Promise<void> {
    const flow = await this.require(flowId);
    const problem = problemOf(flow.diagram);
    if (problem !== null) throw new ValidationError<FlowRefusal>(problem.reason);
    if (flow.activeSince !== null) return;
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
    const flow = await this.flowRepository.findById(flowId);
    if (flow === null) throw new NotFoundError<FlowRefusal>("flow-not-found");
    return flow;
  }
}
