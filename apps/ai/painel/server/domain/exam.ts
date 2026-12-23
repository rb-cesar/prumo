// Põe as suas frases de prova no formato que o avaliador do experimento lê.
import { addDays } from "../../../../../doc/experiments/ia-local/gastos/treino/calendario.mjs";
import type { Item, Phrase } from "../../shared/phrases.ts";

function expectedOf(item: Item, today: string) {
  if (item.action === "createExpense") {
    return { acao: "gasto", valor: item.amount, envelope: [item.envelopeName] };
  }
  if (item.action === "createTask") {
    return {
      acao: "tarefa",
      dia: item.days === null ? null : addDays(today, item.days),
      hora: item.time,
      valor: item.amount,
      sentido: item.direction,
      feito: item.done === true,
    };
  }
  return { acao: "fora" };
}

export const examCases = (phrases: Phrase[]) =>
  phrases.map(({ hoje, frase, itens }) => ({
    grupo: "suas frases",
    hoje,
    frase,
    itens: itens.map((item) => expectedOf(item, hoje)),
  }));
