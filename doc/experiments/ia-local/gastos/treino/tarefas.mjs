// Frases de tarefa: o que a pessoa ainda vai fazer, pagar ou receber, e compromissos.
// Cada gerador devolve { text, item } e recebe o sorteio e o "hoje" daquela frase.
import { taskItem } from "./itens.mjs";
import {
  maybeDeadline,
  NO_DEADLINE,
  randomDay,
  randomDeadline,
  randomOverdue,
  randomPast,
} from "./prazos.mjs";
import { randomAmount } from "./valores.mjs";
import { BILLS, PEOPLE, SPENDING, WISHES } from "./vocabulario.mjs";
import { CONTEXTS, EVENTS, of, PAST_ACTIONS, TASKS, THINGS_SOLD } from "./vocabulario-tarefas.mjs";

const capitalized = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** O prazo vai no fim, na maior parte das vezes, ou no começo. */
function placeDeadline(random, core, deadlineText) {
  if (deadlineText === "") return core;
  if (random.chance(0.78)) return `${core}${random.chance(0.08) ? "," : ""} ${deadlineText}`;
  const hasInnerComma = deadlineText.includes(",");
  return `${deadlineText}${random.chance(hasInnerComma ? 0.7 : 0.3) ? "," : ""} ${core}`;
}

function finish(text, title, deadline, extras = {}) {
  const { days, time } = deadline;
  return { text, item: taskItem(text, title, { days, time, ...extras }) };
}

const INTENT_FORMS = [
  (task) => `preciso ${task}`,
  (task) => `preciso ${task}`,
  (task) => `tenho que ${task}`,
  (task) => `tenho que ${task}`,
  (task) => `tenho de ${task}`,
  (task) => `vou ${task}`,
  (task) => `ainda tenho que ${task}`,
  (task) => `preciso lembrar de ${task}`,
  (task) => `não posso esquecer de ${task}`,
  (task) => `não esquecer de ${task}`,
  (task) => `me lembra de ${task}`,
  (task) => `lembrete: ${task}`,
  (task) => `falta ${task}`,
  (task) => `quero ${task}`,
  (task) => `irei ${task}`,
  (task) => `irei ${task}`,
  (task) => `pretendo ${task}`,
  (task) => `devo ${task}`,
];

/** "preciso ligar para o banco amanhã": a pessoa diz que tem algo a fazer. */
export function intentTask(random, today) {
  const { infinitive } = random.pick(TASKS);
  const deadline = maybeDeadline(random, today, 0.7);
  const core = random.pick(INTENT_FORMS)(infinitive);
  return finish(placeDeadline(random, core, deadline.text), capitalized(infinitive), deadline);
}

/** "Montar um relatório": só a ação, no infinitivo ou no imperativo, sem dizer que precisa. */
export function bareTask(random, today) {
  const { infinitive, imperative } = random.pick(TASKS);
  const deadline = maybeDeadline(random, today, 0.55);
  const core = random.pick([infinitive, infinitive, imperative]);
  return finish(placeDeadline(random, core, deadline.text), capitalized(infinitive), deadline);
}

/** "dentista sexta", "tenho reunião": o compromisso dito como coisa. O título é o nome dele. */
export function eventTask(random, today) {
  const event = random.pick(EVENTS);
  const title = capitalized(event);
  if (random.chance(0.06)) return finish(event, title, NO_DEADLINE);
  if (random.chance(0.4)) {
    const deadline = randomDeadline(random, today);
    return finish(placeDeadline(random, event, deadline.text), title, deadline);
  }
  const deadline = maybeDeadline(random, today, 0.45);
  const core = random.pick([
    `tenho ${event}`,
    `tenho ${event}`,
    `tem ${event}`,
    `marquei ${event}`,
    `${event} marcado`,
  ]);
  return finish(placeDeadline(random, core, deadline.text), title, deadline);
}

/** "o carro quebrou, amanhã vou chamar o técnico": o que aconteceu não vira item, só a tarefa. */
export function storyThenTask(random, today) {
  const context = { text: random.pick(CONTEXTS), item: null };
  return [context, intentTask(random, today)];
}

/** "joguei LOL ontem", "já liguei para o banco": o que a pessoa já fez vira tarefa concluída. */
export function pastTask(random) {
  const [past, infinitive] = random.pick(PAST_ACTIONS);
  const title = capitalized(infinitive);
  const justNow = random.chance(0.1);
  if (justNow) {
    const deadline = { text: "", days: 0, time: null };
    return finish(`acabei de ${infinitive}`, title, deadline, { done: true });
  }
  const deadline = randomPast(random);
  const core = random.chance(0.15) ? `já ${past}` : past;
  return finish(placeDeadline(random, core, deadline.text), title, deadline, { done: true });
}

/** "recebi 500 de salário", "vendi a bicicleta por 200": dinheiro que já entrou é tarefa concluída a receber. */
export function receivedTask(random) {
  const amount = randomAmount(random);
  const person = random.pick(PEOPLE);
  const thing = random.pick(THINGS_SOLD);
  const withValue = random.chance(0.75);
  const said = withValue ? amount.said : null;
  const [core, title] = random.share([
    [0.2, () => [said ? `recebi ${said} de salário` : "recebi o salário", "Receber o salário"]],
    [
      0.1,
      () => [
        said ? `caiu ${said} na minha conta` : "caiu um dinheiro na minha conta",
        "Receber dinheiro",
      ],
    ],
    [
      0.08,
      () => [
        said ? `entrou ${said} do freela` : "entrou o pagamento do freela",
        "Receber do freela",
      ],
    ],
    [0.07, () => [said ? `ganhei ${said} de bônus` : "ganhei o bônus", "Receber o bônus"]],
    [0.07, () => [said ? `me reembolsaram ${said}` : "me reembolsaram", "Receber o reembolso"]],
    [
      0.13,
      () => [said ? `${person} me pagou ${said}` : `${person} me pagou`, `Receber ${of(person)}`],
    ],
    [
      0.05,
      () => [
        said ? `${person} me devolveu ${said}` : `${person} me devolveu o dinheiro`,
        `Receber ${of(person)}`,
      ],
    ],
    [
      0.05,
      () => [
        said ? `recebi ${said} ${of(person)}` : `recebi ${of(person)}`,
        `Receber ${of(person)}`,
      ],
    ],
    [
      0.25,
      () => [
        said
          ? random.pick([`vendi ${thing} por ${said}`, `vendi ${thing} no valor de ${said}`])
          : `vendi ${thing}`,
        `Vender ${thing}`,
      ],
    ],
  ])();
  const deadline = randomPast(random);
  const text = placeDeadline(random, core, deadline.text);
  const extras = {
    done: true,
    ...(withValue ? { amount: amount.reais, direction: "income" } : {}),
  };
  return finish(text, title, deadline, extras);
}

/** Pagar uma conta, com ou sem valor, a vencer ou já vencida. */
export function payTask(random, today) {
  const bill = random.pick(BILLS);
  const title = `Pagar ${bill}`;
  if (random.chance(0.1)) {
    const overdue = randomOverdue(random);
    const text = `${bill} venceu ${overdue.text}`;
    return finish(text, title, overdue);
  }
  if (random.chance(0.45)) {
    const deadline = maybeDeadline(random, today, 0.7);
    const text =
      deadline.text !== "" && random.chance(0.3)
        ? `${bill} vence ${deadline.text}`
        : placeDeadline(random, random.pick(INTENT_FORMS)(`pagar ${bill}`), deadline.text);
    return finish(text, title, deadline);
  }
  const amount = randomAmount(random);
  const deadline = maybeDeadline(random, today, 0.7);
  const extras = { amount: amount.reais, direction: "expense" };
  const text =
    deadline.text !== "" && random.chance(0.3)
      ? `${bill} de ${amount.said} vence ${deadline.text}`
      : placeDeadline(
          random,
          random.pick([
            `pagar ${bill} de ${amount.said}`,
            `preciso pagar ${bill} de ${amount.said}`,
            `tenho que pagar ${amount.said} ${of(bill)}`,
            `pagar ${amount.said} ${of(bill)}`,
          ]),
          deadline.text,
        );
  return finish(text, title, deadline, extras);
}

/** Receber, comprar ou gastar um valor que ainda vai acontecer. */
export function valueTask(random, today) {
  const amount = randomAmount(random);
  const deadline = maybeDeadline(random, today, 0.7);
  return random.share([
    [
      0.45,
      () => {
        const person = random.pick(PEOPLE);
        const core = random.pick([
          `receber ${amount.said} ${of(person)}`,
          `tenho que receber ${amount.said} ${of(person)}`,
          `cobrar ${amount.said} ${of(person)}`,
          `${person} vai me pagar ${amount.said}`,
          `${person} me paga ${amount.said}`,
        ]);
        const title = core.startsWith("cobrar") ? `Cobrar ${of(person)}` : `Receber ${of(person)}`;
        const text = placeDeadline(random, core, deadline.text);
        return finish(text, title, deadline, { amount: amount.reais, direction: "income" });
      },
    ],
    [
      0.3,
      () => {
        const wish = random.pick(WISHES);
        const core = random.pick([
          `comprar ${wish} por ${amount.said}`,
          `preciso comprar ${wish} de ${amount.said}`,
          `vou comprar ${wish} por ${amount.said}`,
        ]);
        const text = placeDeadline(random, core, deadline.text);
        return finish(text, `Comprar ${wish}`, deadline, {
          amount: amount.reais,
          direction: "expense",
        });
      },
    ],
    [
      0.25,
      () => {
        const { place } = random.pick(SPENDING.filter((spending) => spending.place !== ""));
        const core = random.pick([
          `vou gastar uns ${amount.said} ${place}`,
          `vou gastar ${amount.said} ${place}`,
        ]);
        const text = placeDeadline(random, core, deadline.text);
        return finish(text, `Gastar ${place}`, deadline, {
          amount: amount.reais,
          direction: "expense",
        });
      },
    ],
  ])();
}

/**
 * "Amanhã preciso ligar para o banco e pagar a luz": um prazo só, dito no começo, vale para todas.
 * Devolve as tarefas juntas; o prazo aparece só na primeira.
 */
export function sharedDeadlineTasks(random, today) {
  const deadline = { time: null, ...randomDay(random, today) };
  const tasks = Array.from({ length: random.between(2, 3) }, () => random.pick(TASKS));
  const intent = random.pick(INTENT_FORMS);
  return tasks.map(({ infinitive }, position) => {
    const text = position === 0 ? `${deadline.text} ${intent(infinitive)}` : infinitive;
    return finish(text, capitalized(infinitive), deadline);
  });
}
