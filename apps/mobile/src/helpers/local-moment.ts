/** Instantes no dia e na hora do aparelho. */

const twoDigits = (value: number) => String(value).padStart(2, "0");

/** "2026-12-22" */
export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

export const localDayOf = (isoMoment: string): string => formatLocalDate(new Date(isoMoment));

/** "9:05" */
export function localTimeOf(isoMoment: string): string {
  const moment = new Date(isoMoment);
  return `${moment.getHours()}:${twoDigits(moment.getMinutes())}`;
}
