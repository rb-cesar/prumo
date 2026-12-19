import { addDays, parseIsoDate } from "@prumo/shared/helpers/iso-date";

/** Uma semana de domingo a sábado, pelo primeiro e pelo último dia. */
export type Cycle = { start: string; end: string };

export class CycleService {
  /** O ciclo que contém o dia dado. */
  containing(isoDate: string): Cycle {
    const start = addDays(isoDate, -parseIsoDate(isoDate).getUTCDay());
    return { start, end: addDays(start, 6) };
  }
}
