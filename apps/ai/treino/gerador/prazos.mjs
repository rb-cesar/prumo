// Jeitos de dizer quando: o texto e, junto, os dias e a hora certos para aquele "hoje".
// Cada prazo sai como { text, days, time }. Sem prazo: { text: "", days: null, time: null }.
import {
  dayOfMonthOf,
  daysUntilDate,
  daysUntilDayOfMonth,
  daysUntilWeekday,
  weekdayOf,
} from "./calendario.mjs";
import { numberInWords } from "./valores.mjs";

export const NO_DEADLINE = { text: "", days: null, time: null };

const pad = (number) => String(number).padStart(2, "0");

/** Índice = dia da semana (0 é domingo): [nome, nome longo, artigo]. */
const WEEKDAY_NAMES = [
  ["domingo", "domingo", "no"],
  ["segunda", "segunda-feira", "na"],
  ["terça", "terça-feira", "na"],
  ["quarta", "quarta-feira", "na"],
  ["quinta", "quinta-feira", "na"],
  ["sexta", "sexta-feira", "na"],
  ["sábado", "sábado", "no"],
];

function weekdayText(random, weekday) {
  const [short, long, article] = WEEKDAY_NAMES[weekday];
  const name = random.chance(0.25) ? long : short;
  return random.pick([
    name,
    name,
    `${article} ${name}`,
    `${article} ${name}`,
    `pra ${name}`,
    `para ${name}`,
    `até ${name}`,
  ]);
}

const DAYPARTS = ["de manhã", "à tarde", "à noite"];

/** Só o dia, sem hora. */
export function randomDay(random, today) {
  return random.share([
    [0.2, () => ({ text: "amanhã", days: 1 })],
    [0.13, () => ({ text: random.pick(["hoje", "hoje", "ainda hoje"]), days: 0 })],
    [0.06, () => ({ text: "depois de amanhã", days: 2 })],
    [
      0.22,
      () => {
        const weekday = random.pick(
          [0, 1, 2, 3, 4, 5, 6].filter((day) => day !== weekdayOf(today)),
        );
        return { text: weekdayText(random, weekday), days: daysUntilWeekday(today, weekday) };
      },
    ],
    [
      0.11,
      () => {
        const day = random.pick(
          Array.from({ length: 28 }, (_, index) => index + 1).filter(
            (candidate) => candidate !== dayOfMonthOf(today),
          ),
        );
        const words = day > 1 && random.chance(0.15) ? numberInWords(day) : String(day);
        const text = random.pick([
          `dia ${words}`,
          `dia ${words}`,
          `no dia ${words}`,
          `para o dia ${words}`,
          `até dia ${words}`,
        ]);
        return { text, days: daysUntilDayOfMonth(today, day) };
      },
    ],
    [
      0.05,
      () => {
        const day = random.between(1, 28);
        const month = random.between(1, 12);
        const text = random.pick([
          `${day}/${month}`,
          `dia ${day}/${month}`,
          `${pad(day)}/${pad(month)}`,
        ]);
        return { text, days: daysUntilDate(today, day, month) };
      },
    ],
    [
      0.09,
      () => {
        const count = random.between(3, 30);
        return random.share([
          [0.4, () => ({ text: `daqui a ${count} dias`, days: count })],
          [0.3, () => ({ text: `em ${count} dias`, days: count })],
          [0.1, () => ({ text: `daqui a ${numberInWords(count)} dias`, days: count })],
          [0.1, () => ({ text: "daqui a uma semana", days: 7 })],
          [0.1, () => ({ text: "daqui a duas semanas", days: 14 })],
        ])();
      },
    ],
  ])();
}

/** Uma hora redonda ou quebrada, entre 7h e 22h (e, de vez em quando, meia-noite). */
export function randomClock(random) {
  if (random.chance(0.02)) return { text: "meia-noite", time: "00:00" };
  const hour = random.pick([
    7, 8, 9, 9, 10, 11, 12, 13, 14, 14, 15, 16, 17, 18, 18, 19, 20, 20, 21, 22,
  ]);
  const minute = random.chance(0.6) ? 0 : random.pick([15, 30, 30, 45, 10, 20, 40, 5]);
  const time = `${pad(hour)}:${pad(minute)}`;
  const at = random.pick(["às ", "às ", "as ", ""]);
  const numeric = minute === 0 ? `${hour}h` : `${hour}h${pad(minute)}`;
  if (hour === 12 && minute === 0 && random.chance(0.5)) {
    return { text: random.pick(["meio-dia", "ao meio-dia"]), time };
  }
  const twelve = hour > 12 ? hour - 12 : hour;
  const period = hour >= 19 ? "da noite" : hour >= 13 ? "da tarde" : "da manhã";
  const forms = [
    () => `${at}${numeric}`,
    () => `${at}${numeric}`,
    () => `${hour}:${pad(minute)}`,
    () => (minute === 0 ? `${at}${hour}h00` : `${at}${numeric}`),
    () => `por volta das ${numeric}`,
    () => `após às ${numeric}`,
    () => (minute === 0 ? `${at}${hour} horas` : `${at}${numeric}`),
    () => (minute === 0 ? `às ${hour}` : `${at}${numeric}`),
  ];
  if (hour !== 12 && twelve !== 1) {
    const said =
      minute === 0 ? `${twelve}` : minute === 30 ? `${twelve} e meia` : `${twelve}h${pad(minute)}`;
    forms.push(
      () => `${at}${said} ${period}`,
      () => `${at}${said} ${period}`,
    );
    if (minute === 0) forms.push(() => `${at}${numberInWords(twelve)} ${period}`);
  }
  if (minute === 0) forms.push(() => `${at}${numberInWords(hour)} horas`);
  return { text: random.pick(forms)(), time };
}

const FUZZY = [
  "no fim de semana",
  "semana que vem",
  "mês que vem",
  "um dia desses",
  "essa semana",
  "qualquer dia",
  "fim do mês",
  "de manhã",
  "à noite",
  "à tarde",
  "pela manhã",
  "pela manhã",
  "pela noite",
  "durante a tarde",
  "durante a noite",
  "de madrugada",
  "no próximo mês",
  "no mês que vem",
  "no mês que vêm",
  "na semana que vem",
];

/**
 * Um prazo qualquer: só o dia, dia e hora, só a hora (vale hoje), um período do dia ("amanhã à noite")
 * ou algo vago demais ("semana que vem"), que não vira dia.
 */
export function randomDeadline(random, today) {
  return random.share([
    [0.5, () => randomDay(random, today)],
    [
      0.2,
      () => {
        const day = randomDay(random, today);
        const clock = randomClock(random);
        const comma = random.chance(0.25) ? "," : "";
        const text = random.chance(0.85)
          ? `${day.text}${comma} ${clock.text}`
          : `${clock.text}${comma} ${day.text}`;
        return { text, days: day.days, time: clock.time };
      },
    ],
    [0.12, () => ({ ...randomClock(random), days: 0 })],
    [0.1, () => ({ text: random.pick(FUZZY), days: null, time: null })],
    [
      0.08,
      () => {
        const day = random.pick([
          { text: "hoje", days: 0 },
          { text: "hoje", days: 0 },
          { text: "amanhã", days: 1 },
        ]);
        return { text: `${day.text} ${random.pick(DAYPARTS)}`, days: day.days, time: null };
      },
    ],
  ])();
}

/** Um prazo, ou nenhum, conforme a chance. */
export function maybeDeadline(random, today, chance) {
  return random.chance(chance) ? randomDeadline(random, today) : NO_DEADLINE;
}

/** Quando algo que já foi feito aconteceu: hoje, ontem, há alguns dias, ou não se diz. */
export function randomPast(random) {
  return random.share([
    [0.3, () => NO_DEADLINE],
    [
      0.25,
      () => ({
        text: random.pick(["hoje", "hoje", "hoje cedo", "hoje de manhã", "hoje à tarde"]),
        days: 0,
        time: null,
      }),
    ],
    [0.2, () => ({ text: "ontem", days: -1, time: null })],
    [0.04, () => ({ text: "ontem e hoje", days: null, time: null })],
    [0.05, () => ({ text: "anteontem", days: -2, time: null })],
    [0.05, () => ({ text: "ontem à noite", days: -1, time: null })],
    [
      0.07,
      () => {
        const count = random.between(3, 20);
        return { text: `há ${count} dias`, days: -count, time: null };
      },
    ],
    [
      0.08,
      () => {
        const clock = randomClock(random);
        return { text: `hoje ${clock.text}`, days: 0, time: clock.time };
      },
    ],
    [
      0.05,
      () => {
        const clock = randomClock(random);
        return { text: `ontem ${clock.text}`, days: -1, time: clock.time };
      },
    ],
  ])();
}

/** Já passou: "venceu ontem", "venceu há 3 dias". */
export function randomOverdue(random) {
  return random.share([
    [0.5, () => ({ text: "ontem", days: -1 })],
    [0.2, () => ({ text: "anteontem", days: -2 })],
    [
      0.3,
      () => {
        const count = random.between(3, 20);
        return { text: `há ${count} dias`, days: -count };
      },
    ],
  ])();
}
