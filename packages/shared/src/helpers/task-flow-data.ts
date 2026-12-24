import type { FlowData } from "trama-engine";

/** O que se lê de uma tarefa; um helper não conhece os formatos das camadas de cima. */
type FlowedTask = {
  title: string;
  money: { amountInCents: number; direction: "expense" | "income" } | null;
  dueDate: string | null;
  dueTime: string | null;
  priority: "high" | "medium" | "low";
  status: "open" | "closed";
};

const DIRECTION_NAMES: Record<"expense" | "income", string> = {
  expense: "despesa",
  income: "receita",
};
const PRIORITY_NAMES: Record<FlowedTask["priority"], string> = {
  high: "alta",
  medium: "média",
  low: "baixa",
};

/**
 * Os dados de uma tarefa como um fluxo os recebe, com os nomes que a pessoa vê no código. O que a
 * tarefa não tem vem `null`. É o mesmo na API, quando o fluxo roda, e no editor, quando se monta.
 */
export function taskFlowData(task: FlowedTask, milestoneTitle: string | null): FlowData {
  return {
    titulo: task.title,
    valor: task.money === null ? null : task.money.amountInCents / 100,
    tipo: task.money === null ? null : DIRECTION_NAMES[task.money.direction],
    prazo: task.dueDate,
    hora: task.dueTime,
    prioridade: PRIORITY_NAMES[task.priority],
    milestone: milestoneTitle,
    situacao: task.status === "closed" ? "concluída" : "aberta",
  };
}
