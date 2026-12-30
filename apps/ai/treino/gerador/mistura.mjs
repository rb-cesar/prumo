// Que tipos de frase entram nos dados, e em que proporção.
import { addDays } from "./calendario.mjs";
import { clauseWithoutSubject, clauseWithoutValue, expenseClause } from "./gastos.mjs";
import { assemble, JOINING_CONNECTORS } from "./montar.mjs";
import { notCreatingClause } from "./nao-cria.mjs";
import {
  bareTask,
  eventTask,
  intentTask,
  pastTask,
  payTask,
  receivedTask,
  sharedDeadlineTasks,
  storyThenTask,
  valueTask,
} from "./tarefas.mjs";

/** O "hoje" de cada frase é um dia qualquer deste intervalo (inclui um ano bissexto). */
const FIRST_TODAY = "2026-01-01";
const TODAYS = 1096;

const several = (random, count, makeClause) =>
  Array.from({ length: count }, () => makeClause(random));

const inRandomOrder = (random, clauses) => (random.chance(0.5) ? clauses : clauses.reverse());

/**
 * Quanto de cada tipo de frase entra nos dados. As fatias somam 1. O terceiro item, quando existe, são
 * os únicos conectores que servem: um prazo dito no começo vale para todos os pedaços ligados por "e".
 */
const onlyNotCreating = (random) => [notCreatingClause(random)];
const expenseAndNotCreating = (random) =>
  inRandomOrder(random, [expenseClause(random), notCreatingClause(random)]);
const taskAndNotCreating = (random, today) =>
  inRandomOrder(random, [intentTask(random, today), notCreatingClause(random)]);

/** As que têm pedaço "não cria nada": quem também pesquisa, muda e apaga usa as suas. */
export const NOT_CREATING_KINDS = new Set([
  onlyNotCreating,
  expenseAndNotCreating,
  taskAndNotCreating,
]);

export const KINDS = [
  [0.17, (random) => [expenseClause(random)]],
  [0.07, (random) => several(random, 2, expenseClause)],
  [0.03, (random) => several(random, random.between(3, 4), expenseClause)],
  [0.04, (random) => [clauseWithoutValue(random)]],
  [0.02, (random) => [clauseWithoutSubject(random)]],
  [0.02, (random) => [expenseClause(random), clauseWithoutValue(random)]],
  [0.08, (random, today) => [intentTask(random, today)]],
  [0.04, (random, today) => [bareTask(random, today)]],
  [0.06, (random, today) => [eventTask(random, today)]],
  [0.06, (random, today) => [payTask(random, today)]],
  [0.05, (random, today) => [valueTask(random, today)]],
  [
    0.03,
    (random, today) =>
      Array.from({ length: random.between(2, 3) }, () =>
        random.pick([intentTask, intentTask, bareTask, payTask, eventTask])(random, today),
      ),
  ],
  [0.02, (random, today) => sharedDeadlineTasks(random, today), JOINING_CONNECTORS],
  [0.03, (random, today) => storyThenTask(random, today), [", ", ", ", ". ", " e "]],
  [0.05, (random) => [pastTask(random)]],
  [0.03, (random) => [receivedTask(random)]],
  [0.09, onlyNotCreating],
  [
    0.05,
    (random, today) =>
      inRandomOrder(random, [
        expenseClause(random),
        random.pick([eventTask(random, today), pastTask(random), intentTask(random, today)]),
      ]),
  ],
  [0.04, expenseAndNotCreating],
  [0.02, taskAndNotCreating],
];

export function randomExample(random, kinds = KINDS) {
  const hoje = addDays(FIRST_TODAY, random.between(0, TODAYS - 1));
  let draw = random.next();
  const [, makeClauses, connectors] =
    kinds.find(([share]) => {
      draw -= share;
      return draw <= 0;
    }) ?? kinds[0];
  return { hoje, ...assemble(random, makeClauses(random, hoje), connectors) };
}
