/* Datas e horas como a Agenda do Google as escreve: a hora do relógio da parede, mais o fuso. */

const MINUTE_IN_MS = 60_000;

/** `2026-12-23` e `23:30` mais 60 minutos dão `2026-12-24T00:30:00`. */
export function addMinutes(date: string, time: string, minutes: number): string {
  const moment = new Date(`${date}T${time}:00Z`).getTime() + minutes * MINUTE_IN_MS;
  return new Date(moment).toISOString().slice(0, 19);
}

export function addDays(date: string, days: number): string {
  return addMinutes(date, "00:00", days * 24 * 60).slice(0, 10);
}
