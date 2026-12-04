import { addDays } from "../../helpers/iso-date";
import { Cycle } from "./cycle";
import type { TaskScope } from "./task-list";

/** O "quando" como a IA o devolve: dias a partir de hoje e a hora. Os dois são opcionais. */
export type DueMomentInput = { days: number | null; time: string | null };

/** Mais do que isso, para um lado ou para o outro, não é um prazo razoável. */
const MAX_DAYS_AWAY = 366;

/** De 00:00 a 23:59, com dois dígitos em cada parte. */
const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Só a hora, sem dia, vale hoje. Um dia absurdo derruba o prazo inteiro. */
function usableDays(days: number | null, time: string | null): number | null {
  if (days === null) return time === null ? null : 0;
  return Number.isInteger(days) && Math.abs(days) <= MAX_DAYS_AWAY ? days : null;
}

/**
 * O prazo de uma tarefa pedida pelo chat. A IA diz quantos dias a partir de hoje e que horas; o
 * código calcula a data e decide o lugar. Imutável; "hoje" entra por parâmetro.
 */
export class DueMoment {
  private readonly today: string;
  private readonly days: number | null;
  private readonly time: string | null;

  constructor(input: DueMomentInput, today: string) {
    this.today = today;
    this.time = input.time !== null && TIME_OF_DAY.test(input.time) ? input.time : null;
    this.days = usableDays(input.days, this.time);
  }

  get dueDate(): string | null {
    return this.days === null ? null : addDays(this.today, this.days);
  }

  /** Só existe junto de uma data. */
  get dueTime(): string | null {
    return this.days === null ? null : this.time;
  }

  /** Dentro do ciclo atual, vai para o ciclo; o resto, inclusive sem prazo, vai para o backlog. */
  get placement(): TaskScope {
    const { dueDate } = this;
    return dueDate !== null && Cycle.containing(this.today).includes(dueDate) ? "cycle" : "backlog";
  }
}
