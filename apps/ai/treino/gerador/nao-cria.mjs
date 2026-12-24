// Frases que não criam nada: pergunta, cumprimento, mexer no que já está no app, quanto a pessoa tem,
// guardar dinheiro, meta, o que não aconteceu. Muitas parecem as de gasto e de tarefa de propósito.
import { unsupportedItem } from "./itens.mjs";
import { randomAmount } from "./valores.mjs";
import { BILLS, OTHER_PHRASES, SPENDING, WISHES } from "./vocabulario.mjs";
import { TASKS } from "./vocabulario-tarefas.mjs";

const DAY_WORDS = ["hoje", "amanhã", "sexta", "segunda", "sábado"];

export const NOT_CREATING = [
  // Quanto a pessoa tem.
  [
    (_, v) => `tenho ${v} na conta`,
    (_, v) => `tenho ${v}`,
    (_, v) => `estou com ${v} na carteira`,
    (_, v) => `sobrou ${v}`,
    (_, v) => `meu saldo é ${v}`,
  ],
  // Guardar dinheiro e metas.
  [
    (_, v) => `guardei ${v} na reserva`,
    (r, v) => `separa ${v} para ${r.pick(WISHES)}`,
    (r, v) => `quero juntar ${v} para ${r.pick(WISHES)}`,
    (r, v) => `cria uma meta de ${v} para ${r.pick(WISHES)}`,
    (_, v) => `coloquei ${v} na poupança`,
    (_, v) => `investi ${v} esse mês`,
    (_, v) => `quero economizar ${v} por mês`,
  ],
  // Perguntas sobre o dinheiro.
  [
    (r) => `quanto eu gastei ${r.pick(SPENDING.filter((s) => s.place)).place} esse mês?`,
    (r) => `quanto ainda tenho no envelope de ${r.pick(["Mercado", "Lazer", "Saúde"])}?`,
    (r, v) => `dá para gastar ${v} com ${r.pick(WISHES)}?`,
    (_, v) => `será que cabe uma compra de ${v} esse mês?`,
    () => `qual foi meu maior gasto da semana?`,
    () => `quanto falta pagar esse mês?`,
    (r) => `quando vence ${r.pick(BILLS)}?`,
  ],
  // Perguntas sobre as tarefas.
  [
    (r) => `o que eu tenho para fazer ${r.pick(DAY_WORDS)}?`,
    () => `quais são as minhas tarefas?`,
    () => `quantas tarefas eu tenho hoje?`,
    (r) => `tenho alguma reunião ${r.pick(["hoje", "amanhã", "sexta"])}?`,
    (r) => `o que tenho marcado para ${r.pick(["sexta", "segunda", "sábado"])}?`,
    () => `o que está atrasado?`,
  ],
  // Mexer no que já está no app: gasto.
  [
    () => `apaga o último gasto`,
    (_, v) => `exclui a compra de ${v}`,
    (r) => `remove o gasto com ${r.pick(SPENDING.filter((s) => s.thing)).thing}`,
    (_, v) => `muda o valor do último lançamento para ${v}`,
    (r) => `o gasto ${r.pick(SPENDING.filter((s) => s.place)).place} está errado, apaga`,
    (_, v) => `na verdade foi ${v}`,
    (_, v) => `errei, eram ${v}`,
    (_, v) => `corrige o último para ${v}`,
  ],
  // Mexer no que já está no app: tarefa. Pares das frases de tarefa, de propósito.
  [
    (r) => `apaga a tarefa de ${r.pick(TASKS).infinitive}`,
    (r) => `exclui a tarefa ${r.pick(TASKS).infinitive}`,
    (r) => `marca como feita a tarefa de ${r.pick(TASKS).infinitive}`,
    (r) => `conclui a tarefa de ${r.pick(TASKS).infinitive}`,
    (r) => `muda a tarefa de ${r.pick(TASKS).infinitive} para ${r.pick(DAY_WORDS)}`,
    (r) => `adia a tarefa de ${r.pick(TASKS).infinitive}`,
    () => `apaga a última tarefa`,
    () => `desfaz a tarefa que eu criei`,
  ],
  // Não aconteceu.
  [
    (r, v) => `quase comprei ${r.pick(WISHES)} de ${v}`,
    (r, v) => `não comprei ${r.pick(WISHES)}, estava ${v}`,
    (r, v) => `desisti de gastar ${v} com ${r.pick(WISHES)}`,
    (r, v) => `vi ${r.pick(WISHES)} por ${v} mas não levei`,
    (_, v) => `pensei em gastar ${v} e deixei pra lá`,
  ],
];

export function notCreatingClause(random) {
  const text = random.chance(0.1)
    ? random.pick(OTHER_PHRASES)
    : random.pick(random.pick(NOT_CREATING))(random, randomAmount(random).said);
  return { text, item: unsupportedItem(text) };
}
