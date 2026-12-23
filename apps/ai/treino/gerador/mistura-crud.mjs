// A proporção das frases quando o modelo também pesquisa, muda e apaga. Criar continua igual ao de antes,
// menos nas frases "não cria nada" que agora têm ação própria.
import { deleteClause, findClause, milestoneClause, updateClause } from "./crud.mjs";
import { unsupportedItem } from "./itens.mjs";
import { KINDS, NOT_CREATING_KINDS, randomExample } from "./mistura.mjs";
import { NOT_CREATING } from "./nao-cria.mjs";
import { intentTask } from "./tarefas.mjs";
import { randomAmount } from "./valores.mjs";
import { OTHER_PHRASES } from "./vocabulario.mjs";

/**
 * Grupos do nao-cria.mjs que continuam sem ação: saldo, guardar dinheiro, pergunta sobre dinheiro e o que
 * não aconteceu. Os de tarefa (perguntar, apagar, mudar) viraram find, delete e update. Os de gasto ("apaga
 * o último", "errei, eram 50") esperam a regra de "o último".
 */
const STILL_UNSUPPORTED = [0, 1, 2, 4, 6].map((index) => NOT_CREATING[index]);

export function unsupportedClause(random) {
  const text = random.chance(0.1)
    ? random.pick(OTHER_PHRASES)
    : random.pick(random.pick(STILL_UNSUPPORTED))(random, randomAmount(random).said);
  return { text, item: unsupportedItem(text) };
}

const CREATING = KINDS.filter(([, make]) => !NOT_CREATING_KINDS.has(make));
const CREATING_SHARE = CREATING.reduce((sum, [share]) => sum + share, 0);

/** Quanto de cada operação. O que sobra é de criar tarefa e gasto. */
const OPERATIONS = [
  [0.14, (random, today) => [findClause(random, today)]],
  [0.2, (random, today) => [updateClause(random, today)]],
  [0.12, (random, today) => [deleteClause(random, today)]],
  [0.04, (random, today) => [milestoneClause(random, today)]],
  [0.03, (random, today) => [updateClause(random, today), intentTask(random, today)]],
  [0.02, (random, today) => [deleteClause(random, today), updateClause(random, today)]],
  [0.05, (random) => [unsupportedClause(random)]],
];
const LEFT_FOR_CREATING = 1 - OPERATIONS.reduce((sum, [share]) => sum + share, 0);

export const CRUD_KINDS = [
  ...OPERATIONS,
  ...CREATING.map(([share, make, connectors]) => [
    (share / CREATING_SHARE) * LEFT_FOR_CREATING,
    make,
    connectors,
  ]),
];

export const randomCrudExample = (random) => randomExample(random, CRUD_KINDS);
