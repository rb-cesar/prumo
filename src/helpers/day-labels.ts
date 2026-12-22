/** Nomes de dias e meses em português, para telas que falam de datas. Regra pura: "hoje" entra por parâmetro. */
import { daysBetween, parseIsoDate } from "./iso-date";

const WEEKDAY_NAMES_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const WEEKDAY_NAMES_LONG = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];
const MONTH_NAMES_SHORT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];
const MONTH_NAMES_LONG = [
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

/** "Hoje", "Ontem", "Amanhã" ou, por exemplo, "qua, 18 nov". */
export function describeDay(isoDate: string, today: string): string {
  const daysFromToday = daysBetween(today, isoDate);
  if (daysFromToday === 0) return "Hoje";
  if (daysFromToday === -1) return "Ontem";
  if (daysFromToday === 1) return "Amanhã";
  const date = parseIsoDate(isoDate);
  return `${WEEKDAY_NAMES_SHORT[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTH_NAMES_SHORT[date.getUTCMonth()]}`;
}

/** "nov": o nome curto do mês, para gráficos e tabelas. */
export function shortMonthName(isoDate: string): string {
  return MONTH_NAMES_SHORT[parseIsoDate(isoDate).getUTCMonth()] ?? "";
}

/** Nome do mês sozinho, como em "Envelopes de novembro". */
export function monthName(isoDate: string): string {
  return MONTH_NAMES_LONG[parseIsoDate(isoDate).getUTCMonth()] ?? "";
}

/** "Novembro de 2026", para subtítulos de tela. */
export function describeMonth(isoDate: string): string {
  const name = monthName(isoDate);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${parseIsoDate(isoDate).getUTCFullYear()}`;
}

/** "quarta-feira, 2 de dezembro de 2026": o dia por extenso, como a IA lê o "hoje". */
export function describeFullDate(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  return `${WEEKDAY_NAMES_LONG[date.getUTCDay()]}, ${date.getUTCDate()} de ${monthName(isoDate)} de ${date.getUTCFullYear()}`;
}

/** A partir desta distância, o dia e o mês sozinhos deixam dúvida sobre o ano. */
const DAYS_FROM_WHICH_THE_YEAR_IS_SHOWN = 330;

/** "30 jan", ou "30 jan 2028" quando está longe de hoje. */
export function describeShortDate(isoDate: string, today: string): string {
  const date = parseIsoDate(isoDate);
  const dayText = `${date.getUTCDate()} ${shortMonthName(isoDate)}`;
  const isFar = Math.abs(daysBetween(today, isoDate)) >= DAYS_FROM_WHICH_THE_YEAR_IS_SHOWN;
  return isFar ? `${dayText} ${date.getUTCFullYear()}` : dayText;
}

/** "terça, 22 de dezembro", para o alto da tela Hoje. */
export function describeWeekday(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  const weekday = WEEKDAY_NAMES_LONG[date.getUTCDay()]?.replace("-feira", "");
  return `${weekday}, ${date.getUTCDate()} de ${monthName(isoDate)}`;
}
