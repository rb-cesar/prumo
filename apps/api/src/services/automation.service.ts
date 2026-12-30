import type { EventStore } from "@prumo/event-log";
import { SerialQueue } from "@prumo/shared/helpers/serial-queue";
import type { FlowRefusal, RunFlowRequest, StepAnswer } from "@prumo/shared/schemas/flow.schema";
import {
  type CalendarActions,
  deliverExternalSignals,
  type EmailActions,
  type ExternalAdapter,
  type FlowTools,
  type GitHubActions,
  type GoogleFileActions,
  listenedChannels,
  type MilestoneActions,
  type Notices,
  type ScriptSandbox,
  type StepOutcome,
  type StepRefusal,
  TramaEngine,
} from "trama-engine";
import { NotFoundError, ValidationError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import type { FlowRepository } from "../repositories/flow.repository.ts";
import type { FlowRunRepository } from "../repositories/flow-run.repository.ts";
import type { FlowRunCanceller } from "./flow.service.ts";
import type { FlowTaskService } from "./flow-task.service.ts";

type AutomationDependencies = {
  flowRepository: FlowRepository;
  flowRunRepository: FlowRunRepository;
  eventStore: EventStore;
  flowTaskService: FlowTaskService;
  notices: Notices;
  milestones: MilestoneActions;
  calendar: ExternalAdapter & CalendarActions;
  github: ExternalAdapter & GitHubActions;
  files: GoogleFileActions;
  email: ExternalAdapter & EmailActions;
  scripts: ScriptSandbox;
  clock: Clock;
};

/**
 * Onde a Trama Engine vive na API: monta o motor com o banco, as tarefas e os avisos de verdade, e lhe
 * entrega o que aconteceu. Tudo passa por uma fila, porque o motor dá um passo de cada vez.
 */
export class AutomationService implements FlowRunCanceller {
  private readonly queue = new SerialQueue();
  private readonly engine: TramaEngine;
  /** As ferramentas dos blocos; o teste do fluxo usa só as leituras. */
  readonly tools: FlowTools;
  private readonly eventStore: EventStore;
  private readonly flowTaskService: FlowTaskService;
  private readonly flowRepository: FlowRepository;
  /** Os serviços de fora. Um serviço novo entra nesta lista. */
  private readonly adapters: readonly ExternalAdapter[];
  private readonly clock: Clock;

  constructor(dependencies: AutomationDependencies) {
    const { flowRepository, flowRunRepository, notices, scripts } = dependencies;
    this.eventStore = dependencies.eventStore;
    this.flowTaskService = dependencies.flowTaskService;
    this.clock = dependencies.clock;
    this.flowRepository = flowRepository;
    this.adapters = [dependencies.calendar, dependencies.github, dependencies.email];
    this.tools = {
      now: () => this.clock.now(),
      timeZone: this.clock.timeZone,
      tasks: this.flowTaskService,
      milestones: dependencies.milestones,
      notices,
      calendar: dependencies.calendar,
      github: dependencies.github,
      files: dependencies.files,
      email: dependencies.email,
      scripts,
    };
    this.engine = new TramaEngine({
      flows: flowRepository,
      runs: flowRunRepository,
      tools: this.tools,
    });
  }

  /** O que aconteceu aqui dentro, como uma tarefa criada ou concluída, vale na hora. */
  reactToTasks(): Promise<void> {
    return this.queue.add(async () => {
      await this.receivePrumoEvents();
      await this.engine.advance();
    });
  }

  /** O que se repete (horários, prazos, serviços de fora) só anda quando a rotina chama. */
  catchUp(): Promise<void> {
    return this.queue.add(async () => {
      await this.receivePrumoEvents();
      await this.receiveExternalChanges();
      const { timeZone } = this.clock;
      await this.engine.receive({ kind: "tick", now: this.clock.now(), timeZone });
      for (const signal of await this.flowTaskService.dueSignals()) {
        await this.engine.receive(signal);
      }
      await this.engine.advance();
    });
  }

  /**
   * A pessoa respondeu: `approve` dá o passo agora, `refuse` o descarta e `retry` tenta de novo só o que
   * falhou.
   */
  answer(answer: StepAnswer, stepIds: readonly string[]): Promise<void> {
    return this.queue.add(async () => {
      for (const stepId of stepIds) {
        const outcome: StepOutcome = await this.engine[answer](stepId);
        if (!outcome.ok) throw this.refusalOf(outcome.reason);
      }
      await this.engine.advance();
    });
  }

  /** A pessoa mandou rodar agora: o fluxo inteiro, ou só o que leva até um bloco. */
  runNow(flowId: string, request: RunFlowRequest): Promise<void> {
    return this.queue.add(async () => {
      const flow = await this.flowRepository.findById(flowId);
      if (flow === null) throw new NotFoundError<FlowRefusal>("flow-not-found");
      const outcome = await this.engine.runNow(flow, request);
      if (!outcome.ok) throw new ValidationError<FlowRefusal>(outcome.reason);
      await this.engine.advance();
    });
  }

  cancelRunsOf(flowId: string): Promise<void> {
    return this.queue.add(() => this.engine.cancelRunsOf(flowId));
  }

  /** Só conta como lido depois que o motor guardou o acontecimento: nada se perde. */
  private async receivePrumoEvents(): Promise<void> {
    for (const event of await this.eventStore.listUnreadByFlows()) {
      const signal = await this.flowTaskService.signalOf(event);
      if (signal !== null) await this.engine.receive(signal);
      await this.eventStore.markReadByFlows(event.sequence);
    }
  }

  /** Só pergunta a um serviço quando algum fluxo ligado o usa. */
  private async receiveExternalChanges(): Promise<void> {
    const listened = listenedChannels(await this.flowRepository.listActive());
    for (const adapter of this.adapters) {
      // Um serviço fora do ar não para o resto: a próxima passada lê de onde parou.
      try {
        const channels = listened.get(adapter.service);
        if (channels === undefined) {
          await adapter.forget();
          continue;
        }
        const reading = await adapter.listen(channels);
        await deliverExternalSignals(this.engine, reading.signals);
        await reading.commit();
      } catch (error) {
        console.error(error);
      }
    }
  }

  private refusalOf(reason: StepRefusal): Error {
    return reason === "step-not-found" ? new NotFoundError(reason) : new ValidationError(reason);
  }
}
