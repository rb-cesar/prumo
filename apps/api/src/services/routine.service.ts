import { SerialQueue } from "@prumo/shared/helpers/serial-queue";
import type {
  RoutineItemName,
  RoutineReport,
  RoutineResponse,
  RoutineWindow,
} from "@prumo/shared/schemas/routine.schema";
import { hourlyTimes, lastSlot, nextSlot } from "../helpers/routine-times.ts";
import type { Clock } from "../infra/clock.ts";
import type { RoutineRepository } from "../repositories/routine.repository.ts";

export type RoutineFindings = Partial<
  Pick<RoutineReport, "emails" | "changedTaskIds" | "dueTaskIds">
>;

/** Uma parte da rotina. Uma parte nova é uma classe nova na lista. */
export type RoutineItem = {
  readonly name: RoutineItemName;
  /** `since`: a última vez que esta parte deu certo; `null` na primeira. */
  run(since: Date | null): Promise<RoutineFindings>;
};

/**
 * A fila do que se repete, de hora em hora. Cada parte tem a sua marca de até onde olhou: a
 * que falha não anda com a marca, e volta na próxima rodada sem segurar as outras.
 */
export class RoutineService {
  private readonly queue = new SerialQueue();
  private readonly repository: RoutineRepository;
  private readonly items: readonly RoutineItem[];
  private readonly clock: Clock;
  private readonly announce: (report: RoutineReport) => Promise<void>;

  constructor(
    repository: RoutineRepository,
    items: readonly RoutineItem[],
    clock: Clock,
    announce: (report: RoutineReport) => Promise<void> = async () => {},
  ) {
    this.repository = repository;
    this.items = items;
    this.clock = clock;
    this.announce = announce;
  }

  async read(): Promise<RoutineResponse> {
    const { from, to, report } = await this.repository.find();
    return { from, to, lastReport: report };
  }

  async saveWindow(window: RoutineWindow): Promise<void> {
    await this.repository.save({ ...(await this.repository.find()), ...window });
  }

  /** Quando o relógio precisa acordar de novo. */
  async nextRunAt(): Promise<Date | undefined> {
    const times = hourlyTimes(await this.repository.find());
    return nextSlot(this.clock.now(), times, this.clock.timeZone);
  }

  /** Roda se um horário chegou e ainda não foi atendido. */
  runIfDue(): Promise<void> {
    return this.queue.add(async () => {
      const state = await this.repository.find();
      const { ranAt } = state;
      const slot = lastSlot(this.clock.now(), hourlyTimes(state), this.clock.timeZone);
      if (slot !== undefined && (ranAt === null || ranAt < slot)) await this.run();
    });
  }

  /** A pessoa mandou rodar agora. */
  runNow(): Promise<RoutineReport> {
    return this.queue.add(() => this.run());
  }

  private async run(): Promise<RoutineReport> {
    const now = this.clock.now();
    const state = await this.repository.find();
    // Marca antes de trabalhar: se o servidor cair no meio, a rodada não recomeça sem parar.
    await this.repository.save({ ...state, ranAt: now });
    const checked = { ...state.checked };
    const report: RoutineReport = {
      ranAt: now.toISOString(),
      emails: null,
      changedTaskIds: [],
      dueTaskIds: [],
      failed: [],
    };
    for (const item of this.items) {
      const since = checked[item.name];
      try {
        Object.assign(report, await item.run(since === undefined ? null : new Date(since)));
        checked[item.name] = now.toISOString();
      } catch (error) {
        console.error(error);
        report.failed.push(item.name);
      }
    }
    // Lidos de novo: os horários podem ter mudado durante a rodada.
    await this.repository.save({ ...(await this.repository.find()), checked, report });
    // Sem esperar: a conversa pode estar no meio de uma resposta.
    void this.announce(report).catch((error) => console.error(error));
    return report;
  }
}
