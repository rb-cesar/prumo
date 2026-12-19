import type { CycleProgress } from "@/controllers/task.controller";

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

function endsText(daysLeft: number): string {
  if (daysLeft === 0) return "termina hoje";
  return `termina em ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"}`;
}

/** O ciclo de hoje: o que já foi concluído e quando termina. */
export function cycleProgressView(progress: CycleProgress): CycleProgressView {
  const { label, daysLeft, plannedCount, doneCount, doneRatio } = progress;
  return {
    cycleLabel: label,
    endsText: endsText(daysLeft),
    summaryText: `${doneCount} de ${plannedCount}`,
    doneRatio,
    donePercentText: String(Math.round(doneRatio * 100)),
  };
}
