import { daysBetween } from "@/helpers/iso-date";
import type { Task } from "@/schemas/task.schema";
import { CycleService } from "@/services/cycle.service";
import { CycleTallyService } from "@/services/cycle-tally.service";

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

function endsText(today: string, end: string): string {
  const daysLeft = daysBetween(today, end);
  if (daysLeft === 0) return "termina hoje";
  return `termina em ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"}`;
}

/** O ciclo de hoje: o que já foi concluído e quando termina. */
export function cycleProgressView(tasks: readonly Task[], today: string): CycleProgressView {
  const cycle = cycleService.containing(today);
  const { plannedCount, doneCount, doneRatio } = cycleTallyService.of(tasks, cycle);
  return {
    cycleLabel: cycle.label,
    endsText: endsText(today, cycle.end),
    summaryText: `${doneCount} de ${plannedCount}`,
    doneRatio,
    donePercentText: String(Math.round(doneRatio * 100)),
  };
}
