// Como a pessoa aponta para algo que já está no app: pelo nome, pelo dia, pela situação ou pelo valor.
// Cada gerador devolve { text, target }, com o trecho dito e o que o modelo deve entender dele.
import { dayOfMonthOf, daysUntilDayOfMonth, daysUntilWeekday, weekdayOf } from "./calendario.mjs";
import { randomAmount } from "./valores.mjs";
import { BILLS, SPENDING } from "./vocabulario.mjs";
import { EVENTS, TASKS } from "./vocabulario-tarefas.mjs";

export const MILESTONES = [
  "reforma da cozinha",
  "viagem de férias",
  "mudança de apartamento",
  "lançamento do site",
  "declaração do imposto",
  "festa de aniversário",
  "entrega do TCC",
  "troca do carro",
];

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const capitalized = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const withoutArticle = (text) => text.replace(/^(os?|as?|uma?) /, "");
const articleOf = (text) => (/^(as?|uma) /.test(text) ? "a" : "o");

/** "a consulta", "o dentista": o gênero pela primeira palavra do compromisso. */
const isFeminine = (event) => /^(?!dentista|dia)\p{L}+(a|ão|agem)(?!\p{L})/u.test(event);

/** Um dia dito como palavra: `said` entra depois de "de" ou "para". */
export function randomDayWord(random, today, { allowPast = true } = {}) {
  return random.share([
    [0.25, () => ({ said: "amanhã", days: 1 })],
    [0.15, () => ({ said: "hoje", days: 0 })],
    [allowPast ? 0.1 : 0, () => ({ said: "ontem", days: -1 })],
    [
      0.32,
      () => {
        const weekday = random.pick([0, 1, 2, 3, 4, 5, 6].filter((d) => d !== weekdayOf(today)));
        return { said: WEEKDAYS[weekday], days: daysUntilWeekday(today, weekday) };
      },
    ],
    [
      0.18,
      () => {
        let day = random.between(1, 28);
        if (day === dayOfMonthOf(today)) day = (day % 28) + 1;
        return { said: `dia ${day}`, days: daysUntilDayOfMonth(today, day) };
      },
    ],
  ])();
}

/** "o dentista", "a tarefa de ligar para o banco", "a conta de luz", "a reforma da cozinha". */
function namedThing(random) {
  return random.share([
    [
      0.3,
      () => {
        const event = random.pick(EVENTS);
        const article = isFeminine(event) ? "a" : "o";
        return { text: `${article} ${event}`, article, target: { name: event } };
      },
    ],
    [
      0.25,
      () => {
        const { infinitive } = random.pick(TASKS);
        const text = random.pick([`a tarefa de ${infinitive}`, `a tarefa ${infinitive}`]);
        return { text, article: "a", target: { type: "task", name: infinitive } };
      },
    ],
    [
      0.18,
      () => {
        const bill = random.pick(BILLS);
        return { text: bill, article: articleOf(bill), target: { name: withoutArticle(bill) } };
      },
    ],
    [
      0.15,
      () => {
        const { thing } = random.pick(SPENDING.filter((spending) => spending.thing));
        const name = withoutArticle(thing);
        return { text: `o gasto com ${name}`, article: "o", target: { type: "task", name } };
      },
    ],
    [
      0.12,
      () => {
        const name = random.pick(MILESTONES);
        const said = random.pick(["o milestone", "o marco", "a"]);
        if (
          said === "a" &&
          !/^(reforma|viagem|mudança|declaração|festa|entrega|troca)/.test(name)
        ) {
          return { text: `o ${name}`, article: "o", target: { name } };
        }
        const type = said === "a" ? null : "milestone";
        return { text: `${said} ${name}`, article: said.charAt(0), target: { type, name } };
      },
    ],
  ])();
}

/** Um registro só, às vezes com o dia ou o valor para não haver dúvida: "o dentista de sexta". */
export function oneThing(random, today) {
  const thing = namedThing(random);
  if (random.chance(0.22)) {
    const day = randomDayWord(random, today);
    return {
      ...thing,
      text: `${thing.text} de ${day.said}`,
      target: { ...thing.target, days: day.days },
    };
  }
  if (random.chance(0.05)) {
    const amount = randomAmount(random);
    return {
      ...thing,
      text: `${thing.text} de ${amount.said}`,
      target: { ...thing.target, amount: amount.reais },
    };
  }
  return thing;
}

/** Uma lista: "minhas tarefas de sexta", "o que está atrasado", "o que já paguei". */
export function manyThings(random, today) {
  const noun = random.pick([
    { text: "as tarefas", type: "task" },
    { text: "minhas tarefas", type: "task" },
    { text: "os milestones", type: "milestone" },
    { text: "os marcos", type: "milestone" },
    { text: "tudo", type: null },
  ]);
  return random.share([
    [
      0.4,
      () => {
        const day = randomDayWord(random, today);
        const of = day.said.startsWith("dia ") ? "do" : "de";
        return {
          text: `${noun.text} ${of} ${day.said}`,
          target: { type: noun.type, days: day.days },
        };
      },
    ],
    [
      0.2,
      () => ({
        text: `${noun.text} ${random.pick(["em atraso", "que atrasaram", "que venceram"])}`,
        target: { type: noun.type, status: "late" },
      }),
    ],
    [
      0.2,
      () => ({
        text: `${noun.text} ${random.pick(["que já concluí", "que terminei", "que já fiz"])}`,
        target: { type: noun.type, status: "done" },
      }),
    ],
    [
      0.1,
      () => ({
        text: `${noun.text} ${random.pick(["em aberto", "pendentes", "que faltam"])}`,
        target: { type: noun.type, status: "open" },
      }),
    ],
    [0.1, () => ({ text: noun.text, target: { type: noun.type } })],
  ])();
}

export const title = capitalized;
