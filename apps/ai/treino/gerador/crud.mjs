// Frases que pesquisam, mudam ou apagam o que já está no app, e que criam milestone.
// Cada gerador devolve { text, item }, como os de tarefas.mjs.
import { MILESTONES, manyThings, oneThing, randomDayWord, title } from "./alvos.mjs";
import { daysUntilWeekday, weekdayOf } from "./calendario.mjs";
import { deleteItem, findItem, milestoneItem, updateItem } from "./itens-crud.mjs";
import { randomClock } from "./prazos.mjs";
import { randomAmount } from "./valores.mjs";
import { TASKS } from "./vocabulario-tarefas.mjs";

const toDay = (said) => (said.startsWith("dia ") ? `para o ${said}` : `para ${said}`);

const clause = (text, item) => ({ text, item: item(text) });

export function findClause(random, today) {
  if (random.chance(0.3)) {
    const thing = oneThing(random, today);
    const text = random.pick([
      `procura ${thing.text}`,
      `acha ${thing.text}`,
      `cadê ${thing.text}?`,
      `quando é ${thing.text}?`,
      `me mostra ${thing.text}`,
      `pesquisa ${thing.text}`,
    ]);
    return clause(text, (source) => findItem(source, thing.target));
  }
  if (random.chance(0.3)) {
    const day = randomDayWord(random, today, { allowPast: false });
    const text = random.pick([
      `o que eu tenho para fazer ${day.said}?`,
      `o que tenho marcado para ${day.said}?`,
      `tem alguma coisa para ${day.said}?`,
      `como está ${day.said}?`,
    ]);
    return clause(text, (source) => findItem(source, { days: day.days }));
  }
  const things = manyThings(random, today);
  const text = random.pick([
    `mostra ${things.text}`,
    `lista ${things.text}`,
    `quero ver ${things.text}`,
    `me fala ${things.text}`,
    `busca ${things.text}`,
    `quais são ${things.text}?`,
  ]);
  return clause(text, (source) => findItem(source, things.target));
}

export function deleteClause(random, today) {
  const thing = oneThing(random, today);
  const text = random.pick([
    `apaga ${thing.text}`,
    `apaga ${thing.text}`,
    `exclui ${thing.text}`,
    `remove ${thing.text}`,
    `deleta ${thing.text}`,
    `pode tirar ${thing.text} da lista`,
    `cancela ${thing.text}`,
    `não preciso mais d${thing.text}`,
  ]);
  return clause(text, (source) => deleteItem(source, thing.target));
}

/** Cada mudança diz como é falada sobre `thing` e o que vai em `changes`. */
const CHANGES = [
  [
    0.34,
    (random, today, thing) => {
      const day = randomDayWord(random, today, { allowPast: false });
      const verb = random.pick(["muda", "passa", "joga", "adia", "remarca", "transfere"]);
      return [`${verb} ${thing} ${toDay(day.said)}`, { days: day.days }];
    },
  ],
  [
    0.1,
    (random, _, thing) => {
      const clock = randomClock(random);
      const verb = random.pick(["muda", "passa", "remarca"]);
      return [`${verb} ${thing} para ${clock.text}`, { time: clock.time }];
    },
  ],
  [
    0.2,
    (random, _, thing, article) => {
      const done = article === "a" ? "feita" : "feito";
      const paid = article === "a" ? "paga" : "pago";
      const text = random.pick([
        `conclui ${thing}`,
        `marca ${thing} como ${done}`,
        `marca como ${paid} ${thing}`,
        `dá baixa n${thing}`,
        `finaliza ${thing}`,
        `fecha ${thing}`,
      ]);
      return [text, { done: true }];
    },
  ],
  [
    0.05,
    (random, _, thing) => [
      random.pick([`reabre ${thing}`, `desmarca ${thing}, ainda não fiz`]),
      { done: false },
    ],
  ],
  [
    0.12,
    (random, _, thing) => {
      const amount = randomAmount(random);
      const text = random.pick([
        `muda o valor d${thing} para ${amount.said}`,
        `corrige ${thing}: são ${amount.said}`,
        `${thing} agora é ${amount.said}`,
      ]);
      return [text, { amount: amount.reais }];
    },
  ],
  [
    0.07,
    (random, _, thing) => {
      const name = random.pick(TASKS).infinitive;
      const text = random.pick([
        `renomeia ${thing} para ${name}`,
        `troca o nome d${thing} para ${name}`,
      ]);
      return [text, { title: title(name) }];
    },
  ],
  [
    0.06,
    (random, _, thing) => {
      const [said, priority] = random.pick([
        ["urgente", "high"],
        ["prioridade alta", "high"],
        ["prioridade média", "medium"],
        ["prioridade baixa", "low"],
      ]);
      const text = random.pick([`marca ${thing} como ${said}`, `coloca ${thing} como ${said}`]);
      return [text, { priority }];
    },
  ],
  [
    0.04,
    (random, _, thing) => {
      const milestone = random.pick(MILESTONES);
      const text = random.pick([
        `coloca ${thing} no milestone ${milestone}`,
        `move ${thing} para o marco ${milestone}`,
      ]);
      return [text, { milestone: title(milestone) }];
    },
  ],
  [
    0.02,
    (random, _, thing) =>
      random.pick([
        [`tira o prazo d${thing}`, { days: null, time: null }],
        [`${thing} não tem mais data`, { days: null, time: null }],
        [`tira o valor d${thing}`, { amount: null }],
      ]),
  ],
];

export function updateClause(random, today) {
  const thing = oneThing(random, today);
  const [said, changes] = random.share(CHANGES)(random, today, thing.text, thing.article);
  return clause(said, (source) => updateItem(source, thing.target, changes));
}

export function milestoneClause(random, today) {
  const name = random.pick(MILESTONES);
  const form = random.pick([
    "cria um milestone",
    "cria o marco",
    "novo milestone:",
    "abre um milestone para",
  ]);
  if (random.chance(0.5)) {
    return clause(`${form} ${name}`, (source) => milestoneItem(source, title(name)));
  }
  const weekday = random.pick([0, 1, 2, 3, 4, 5, 6].filter((d) => d !== weekdayOf(today)));
  const said = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][weekday];
  return clause(`${form} ${name} até ${said}`, (source) =>
    milestoneItem(source, title(name), daysUntilWeekday(today, weekday)),
  );
}
