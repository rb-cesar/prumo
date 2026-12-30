/*
 * Contas com dia e hora de um fuso, sem biblioteca. Quem chama entrega o "agora" e o fuso; sem fuso,
 * vale o do aparelho. No servidor ele é obrigatório: lá o relógio está sempre em UTC.
 */

type WallClock = { year: number; month: number; day: number; hour: number; minute: number };

const formats = new Map<string | undefined, Intl.DateTimeFormat>();

function formatIn(timeZone: string | undefined): Intl.DateTimeFormat {
  const known = formats.get(timeZone);
  if (known !== undefined) return known;
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  });
  formats.set(timeZone, format);
  return format;
}

/** O que o relógio da parede marca naquele instante. */
export function wallClockOf(moment: Date, timeZone?: string): WallClock {
  const parts = new Map(
    formatIn(timeZone)
      .formatToParts(moment)
      .map((part) => [part.type, Number(part.value)]),
  );
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? 0;
  return {
    year: part("year"),
    month: part("month"),
    day: part("day"),
    hour: part("hour"),
    minute: part("minute"),
  };
}

/** Quanto o relógio da parede está adiantado em relação ao UTC, naquele instante. */
function offsetAt(instant: number, timeZone: string | undefined): number {
  const { year, month, day, hour, minute } = wallClockOf(new Date(instant), timeZone);
  return Date.UTC(year, month - 1, day, hour, minute) - Math.floor(instant / 60_000) * 60_000;
}

/** Outro dia, a partir de um momento, no horário dado. */
export function momentAt(
  from: Date,
  daysAhead: number,
  hour: number,
  minute = 0,
  timeZone?: string,
): Date {
  const today = wallClockOf(from, timeZone);
  const wall = Date.UTC(today.year, today.month - 1, today.day + daysAhead, hour, minute);
  // A segunda conta acerta os dias em que o fuso muda (horário de verão).
  const guess = wall - offsetAt(wall, timeZone);
  return new Date(wall - offsetAt(guess, timeZone));
}

const twoDigits = (value: number) => String(value).padStart(2, "0");

/** O dia no fuso, `AAAA-MM-DD`. */
export function dayOf(moment: Date, timeZone?: string): string {
  const { year, month, day } = wallClockOf(moment, timeZone);
  return `${year}-${twoDigits(month)}-${twoDigits(day)}`;
}

/** O horário no fuso, `HH:MM`. */
export function timeOf(moment: Date, timeZone?: string): string {
  const { hour, minute } = wallClockOf(moment, timeZone);
  return `${twoDigits(hour)}:${twoDigits(minute)}`;
}

/** O dia da semana no fuso: 0 é domingo. */
export function weekdayOf(moment: Date, timeZone?: string): number {
  return new Date(`${dayOf(moment, timeZone)}T00:00:00Z`).getUTCDay();
}

/**
 * O começo de um Trigger de horário: a última vez que o horário chegou, hoje ou ontem, desde que depois de
 * o fluxo ser ligado. A rotina olha poucas vezes por dia: o das 21h é atendido na manhã seguinte. A chave
 * é o dia, então cada um vale uma vez. `null` se ainda não chegou.
 */
export function dailyStart(now: Date, time: string, activeSince: Date, timeZone?: string) {
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  const today = momentAt(now, 0, hour, minute, timeZone);
  const moment = today <= now ? today : momentAt(now, -1, hour, minute, timeZone);
  if (moment <= activeSince) return null;
  const day = dayOf(moment, timeZone);
  return { key: day, taskId: null, data: { data: day, hora: time } };
}
