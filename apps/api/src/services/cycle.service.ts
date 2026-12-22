import { addDays, parseIsoDate } from "@prumo/shared/helpers/iso-date";

/** Uma semana de domingo a sábado, pelo primeiro e pelo último dia. */
export type Cycle = { start: string; end: string };

const SHORT_MONTHS = "jan fev mar abr mai jun jul ago set out nov dez".split(" ");

export class CycleService {
  /** O ciclo que contém o dia dado. */
  containing(isoDate: string): Cycle {
    const start = addDays(isoDate, -parseIsoDate(isoDate).getUTCDay());
    return { start, end: addDays(start, 6) };
  }

  /** Como o ciclo se escreve: "8 a 14 nov" ou "29 nov a 5 dez". */
  labelOf({ start, end }: Cycle): string {
    const startDate = parseIsoDate(start);
    const endDate = parseIsoDate(end);
    const endText = `${endDate.getUTCDate()} ${SHORT_MONTHS[endDate.getUTCMonth()]}`;
    return startDate.getUTCMonth() === endDate.getUTCMonth()
      ? `${startDate.getUTCDate()} a ${endText}`
      : `${startDate.getUTCDate()} ${SHORT_MONTHS[startDate.getUTCMonth()]} a ${endText}`;
  }
}
