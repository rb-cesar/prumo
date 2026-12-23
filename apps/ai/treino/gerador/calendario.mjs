// Datas dos dados de treino. Puro: sem relógio. Datas são "AAAA-MM-DD", contadas em UTC.
const WEEKDAYS = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];
const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const DAY_IN_MS = 86_400_000;

const toMilliseconds = (isoDate) => {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};
const fromMilliseconds = (milliseconds) => new Date(milliseconds).toISOString().slice(0, 10);

export const addDays = (isoDate, days) =>
  fromMilliseconds(toMilliseconds(isoDate) + days * DAY_IN_MS);
export const daysBetween = (from, to) =>
  Math.round((toMilliseconds(to) - toMilliseconds(from)) / DAY_IN_MS);
/** 0 é domingo. */
export const weekdayOf = (isoDate) => new Date(toMilliseconds(isoDate)).getUTCDay();
export const dayOfMonthOf = (isoDate) => Number(isoDate.slice(8));

/** "quarta-feira, 2 de dezembro de 2026": o mesmo texto que o app manda (ver o teste de paridade). */
export function describeToday(isoDate) {
  const month = MONTHS[Number(isoDate.slice(5, 7)) - 1];
  return `${WEEKDAYS[weekdayOf(isoDate)]}, ${dayOfMonthOf(isoDate)} de ${month} de ${isoDate.slice(0, 4)}`;
}

/** A mensagem da pessoa, como o app a monta: a data de hoje e, na linha de baixo, a frase. */
export const userMessage = (today, phrase) => `Hoje é ${describeToday(today)}.\n${phrase}`;

/** Dias até a próxima vez daquele dia da semana, de 1 a 7: depois de hoje, nunca hoje. */
export const daysUntilWeekday = (today, weekday) => ((weekday - weekdayOf(today) + 6) % 7) + 1;

/** Dias até a próxima data com aquele dia e mês, depois de hoje. */
export function daysUntilDate(today, day, month) {
  const year = Number(today.slice(0, 4));
  for (const candidateYear of [year, year + 1]) {
    const candidate = `${candidateYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (daysBetween(today, candidate) > 0) return daysBetween(today, candidate);
  }
  throw new Error(`sem data para ${day}/${month}`);
}

/** Dias até a próxima vez daquele dia do mês (de 1 a 28), depois de hoje. */
export function daysUntilDayOfMonth(today, day) {
  const thisMonth = Number(today.slice(5, 7));
  const dayIsAhead = day > dayOfMonthOf(today);
  const month = dayIsAhead ? thisMonth : (thisMonth % 12) + 1;
  const year = Number(today.slice(0, 4)) + (!dayIsAhead && thisMonth === 12 ? 1 : 0);
  const target = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return daysBetween(today, target);
}
