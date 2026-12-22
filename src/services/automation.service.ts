import {
  type Notices,
  type ScriptSandbox,
  type StepOutcome,
  type StepRefusal,
  TramaEngine,
} from "trama-engine";
import { NotFoundError, ValidationError } from "../helpers/application-error";
import { SerialQueue } from "../helpers/serial-queue";
import type { Clock } from "../infra/clock";
import { LocalNotifier } from "../infra/notifier/local-notifier";
import { WorkerScriptSandbox } from "../infra/script-sandbox/worker-script-sandbox";
import { SystemClock } from "../infra/system-clock";
import { type FlowRepository, SqliteFlowRepository } from "../repositories/flow.repository";
import {
  type FlowCursorRepository,
  SqliteFlowCursorRepository,
} from "../repositories/flow-cursor.repository";
import {
  type FlowRunRepository,
  SqliteFlowRunRepository,
} from "../repositories/flow-run.repository";
import {
  SqliteTaskEventRepository,
  type TaskEventRepository,
} from "../repositories/task-event.repository";
import { ServiceBase } from "./_service.base";
import type { FlowRunCanceller } from "./flow.service";
import { FlowTaskService } from "./flow-task.service";

type AutomationDependencies = {
  flowRepository: FlowRepository;
  flowRunRepository: FlowRunRepository;
  flowCursorRepository: FlowCursorRepository;
  taskEventRepository: TaskEventRepository;
  flowTaskService: FlowTaskService;
  notices: Notices;
  scripts: ScriptSandbox;
  clock: Clock;
};

/**
 * Onde a Trama Engine vive no app: monta o motor com o banco, as tarefas e os avisos de verdade, e lhe
 * entrega o que aconteceu. Tudo passa por uma fila, porque o motor dá um passo de cada vez.
 */
export class AutomationService extends ServiceBase implements FlowRunCanceller {
  private readonly queue = new SerialQueue();
  private readonly engine: TramaEngine;
  private readonly flowCursorRepository: FlowCursorRepository;
  private readonly taskEventRepository: TaskEventRepository;
  private readonly flowTaskService: FlowTaskService;
  private readonly clock: Clock;

  constructor({
    flowRepository = new SqliteFlowRepository(),
    flowRunRepository = new SqliteFlowRunRepository(),
    flowCursorRepository = new SqliteFlowCursorRepository(),
    taskEventRepository = new SqliteTaskEventRepository(),
    flowTaskService = new FlowTaskService(),
    notices = new LocalNotifier(),
    scripts = new WorkerScriptSandbox(),
    clock = new SystemClock(),
  }: Partial<AutomationDependencies> = {}) {
    super();
    this.flowCursorRepository = flowCursorRepository;
    this.taskEventRepository = taskEventRepository;
    this.flowTaskService = flowTaskService;
    this.clock = clock;
    this.engine = new TramaEngine({
      flows: flowRepository,
      runs: flowRunRepository,
      tools: { now: () => clock.now(), tasks: flowTaskService, notices, scripts },
    });
  }

  /** Põe o motor em dia com o que aconteceu e com o relógio. Diz se ele fez alguma coisa. */
  catchUp(): Promise<boolean> {
    return this.queue.add(async () => {
      await this.receiveTaskEvents();
      await this.engine.receive({ kind: "tick", now: this.clock.now() });
      return (await this.engine.advance()) > 0;
    });
  }

  /** A pessoa deu o ok: o passo é dado agora. */
  approve(stepId: string): Promise<void> {
    return this.answer([stepId], (id) => this.engine.approve(id));
  }

  refuse(stepId: string): Promise<void> {
    return this.answer([stepId], (id) => this.engine.refuse(id));
  }

  /** Tenta de novo só os passos que falharam. */
  retry(stepIds: readonly string[]): Promise<void> {
    return this.answer(stepIds, (id) => this.engine.retry(id));
  }

  cancelRunsOf(flowId: string): Promise<void> {
    return this.queue.add(() => this.engine.cancelRunsOf(flowId));
  }

  /** O lugar da leitura só anda depois que o motor guardou o acontecimento: nada se perde. */
  private async receiveTaskEvents(): Promise<void> {
    const lastSequence = await this.flowCursorRepository.get();
    for (const event of await this.taskEventRepository.listAfter(lastSequence)) {
      const signal = await this.flowTaskService.signalOf(event);
      if (signal !== null) await this.engine.receive(signal);
      await this.flowCursorRepository.save(event.sequence);
    }
  }

  private answer(
    stepIds: readonly string[],
    give: (stepId: string) => Promise<StepOutcome>,
  ): Promise<void> {
    return this.queue.add(async () => {
      for (const stepId of stepIds) {
        const outcome = await give(stepId);
        if (!outcome.ok) throw this.refusalOf(outcome.reason);
      }
      await this.engine.advance();
    });
  }

  private refusalOf(reason: StepRefusal): Error {
    return reason === "step-not-found" ? new NotFoundError(reason) : new ValidationError(reason);
  }
}
