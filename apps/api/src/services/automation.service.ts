import { SerialQueue } from "@prumo/shared/helpers/serial-queue";
import type { StepAnswer } from "@prumo/shared/schemas/flow.schema";
import {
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
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { CalendarReading } from "./calendar.service.ts";
import type { FlowRunCanceller } from "./flow.service.ts";
import type { FlowTaskService } from "./flow-task.service.ts";

type AutomationDependencies = {
  flowRepository: FlowRepository;
  flowRunRepository: FlowRunRepository;
  taskRepository: TaskRepository;
  flowTaskService: FlowTaskService;
  notices: Notices;
  calendar: { read(): Promise<CalendarReading> };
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
  private readonly taskRepository: TaskRepository;
  private readonly flowTaskService: FlowTaskService;
  private readonly calendar: AutomationDependencies["calendar"];
  private readonly clock: Clock;

  constructor(dependencies: AutomationDependencies) {
    const { flowRepository, flowRunRepository, notices, scripts } = dependencies;
    this.taskRepository = dependencies.taskRepository;
    this.flowTaskService = dependencies.flowTaskService;
    this.clock = dependencies.clock;
    this.calendar = dependencies.calendar;
    this.engine = new TramaEngine({
      flows: flowRepository,
      runs: flowRunRepository,
      tools: {
        now: () => this.clock.now(),
        timeZone: this.clock.timeZone,
        tasks: this.flowTaskService,
        notices,
        scripts,
      },
    });
  }

  /**
   * Põe o motor em dia com o que aconteceu e com o relógio. A agenda fica de fora depois de uma
   * gravação: perguntar ao Google atrasaria a resposta ao app.
   */
  catchUp({ readsCalendar = true } = {}): Promise<void> {
    return this.queue.add(async () => {
      await this.receiveTaskEvents();
      if (readsCalendar) await this.receiveCalendarChanges();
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

  cancelRunsOf(flowId: string): Promise<void> {
    return this.queue.add(() => this.engine.cancelRunsOf(flowId));
  }

  /** Só conta como lido depois que o motor guardou o acontecimento: nada se perde. */
  private async receiveTaskEvents(): Promise<void> {
    for (const event of await this.taskRepository.listEventsUnreadByFlows()) {
      const signal = await this.flowTaskService.signalOf(event);
      if (signal !== null) await this.engine.receive(signal);
      await this.taskRepository.markEventReadByFlows(event.sequence);
    }
  }

  /** A agenda fora do ar não para o resto: a próxima passada lê de onde parou. */
  private async receiveCalendarChanges(): Promise<void> {
    try {
      const { signals, commit } = await this.calendar.read();
      for (const signal of signals) await this.engine.receive(signal);
      await commit();
    } catch (error) {
      console.error(error);
    }
  }

  private refusalOf(reason: StepRefusal): Error {
    return reason === "step-not-found" ? new NotFoundError(reason) : new ValidationError(reason);
  }
}
