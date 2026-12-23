/* Contas com dia e hora locais, sem biblioteca. Quem chama entrega o "agora". */

/** Outro dia, a partir de um momento, no horário dado. */
export function momentAt(from: Date, daysAhead: number, hour: number, minute = 0): Date {
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + daysAhead, hour, minute);
}

const twoDigits = (value: number) => String(value).padStart(2, "0");

/** O dia local, `AAAA-MM-DD`. */
export function dayOf(moment: Date): string {
  return `${moment.getFullYear()}-${twoDigits(moment.getMonth() + 1)}-${twoDigits(moment.getDate())}`;
}

/** O horário local, `HH:MM`. */
export function timeOf(moment: Date): string {
  return `${twoDigits(moment.getHours())}:${twoDigits(moment.getMinutes())}`;
}
