import { addDays } from "@prumo/shared/helpers/iso-date";
import { timeOfDaySchema } from "@prumo/shared/schemas/_schema.base";
import type { TaskPlacement } from "@prumo/shared/schemas/task.schema";
import type { CycleService } from "./cycle.service.ts";

/** O "quando" como a IA o devolve: dias a partir de hoje e a hora. Os dois são opcionais. */
export type DueMomentInput = { days: number | null; time: string | null };

export type DueMoment = Readonly<{
  dueDate: string | null;
  /** Só existe junto de uma data. */
  dueTime: string | null;
  /** Dentro do ciclo atual, vai para o ciclo; o resto, inclusive sem prazo, vai para o backlog. */
  placement: TaskPlacement;
}>;

/** Mais do que isso, para um lado ou para o outro, não é um prazo razoável. */
const MAX_DAYS_AWAY = 366;

/** Só a hora, sem dia, vale hoje. Um dia absurdo derruba o prazo inteiro. */
function usableDays(days: number | null, time: string | null): number | null {
  if (days === null) return time === null ? null : 0;
  return Number.isInteger(days) && Math.abs(days) <= MAX_DAYS_AWAY ? days : null;
}

/** A IA diz quantos dias a partir de hoje e a hora; a data e o lugar saem daqui. */
export class DueMomentService {
  private readonly cycleService: CycleService;

  constructor(cycleService: CycleService) {
    this.cycleService = cycleService;
  }

  of(input: DueMomentInput, today: string): DueMoment {
    const time = timeOfDaySchema("invalid-time").safeParse(input.time).data ?? null;
    const days = usableDays(input.days, time);
    if (days === null) return { dueDate: null, dueTime: null, placement: "backlog" };

    const dueDate = addDays(today, days);
    const { start, end } = this.cycleService.containing(today);
    const isThisWeek = dueDate >= start && dueDate <= end;
    return { dueDate, dueTime: time, placement: isThisWeek ? "cycle" : "backlog" };
  }
}
