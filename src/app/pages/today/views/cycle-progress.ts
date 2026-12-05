import { daysBetween } from "../../../../helpers/iso-date";
import type { Task } from "../../../../schemas/task.schema";
import { type Cycle, CycleService } from "../../../../services/cycle.service";
import { type CycleTally, CycleTallyService } from "../../../../services/cycle-tally.service";

const cycleService = new CycleService();
const cycleTallyService = new CycleTallyService();

export type CycleProgressView = {
  /** "22 a 28 nov" */
  cycleLabel: string;
  /** "termina em 3 dias" */
  endsText: string;
  /** "2 de 5" */
  summaryText: string;
  /** De 0 a 1. */
  doneRatio: number;
  /** "40" */
  donePercentText: string;
};

/** O cartão do ciclo de hoje: o que já foi concluído e quando termina. Imutável. */
export class CycleProgress {
  private readonly cycle: Cycle;
  private readonly today: string;
  private readonly tally: CycleTally;

  constructor(tasks: readonly Task[], today: string) {
    this.cycle = cycleService.containing(today);
    this.today = today;
    this.tally = cycleTallyService.of(tasks, this.cycle);
  }

  toView(): CycleProgressView {
    const { plannedCount, doneCount, doneRatio } = this.tally;
    return {
      cycleLabel: this.cycle.label,
      endsText: this.endsText(),
      summaryText: `${doneCount} de ${plannedCount}`,
      doneRatio,
      donePercentText: String(Math.round(doneRatio * 100)),
    };
  }

  private endsText(): string {
    const daysLeft = daysBetween(this.today, this.cycle.end);
    if (daysLeft === 0) return "termina hoje";
    return `termina em ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"}`;
  }
}
