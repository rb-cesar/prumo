/*
 * Lê até onde uma execução chegou e diz o que vem depois. Só funções puras: tudo sai do diagrama e
 * dos passos já guardados, então dá na mesma calcular agora ou depois de reabrir o app.
 */

import type { FlowData } from "../model/data.ts";
import { needsMoneyApproval } from "../model/diagram.ts";
import type { FlowEdge, FlowNode } from "../model/flow.ts";
import { type FlowRun, type FlowStep, newStep } from "../model/run.ts";

/** O que passou por uma ligação: os dados, nada (o caminho foi descartado) ou ainda não se sabe. */
type Arrival = { kind: "delivered"; data: FlowData } | { kind: "discarded" } | { kind: "open" };

function arrivalOf(run: FlowRun, steps: readonly FlowStep[], edge: FlowEdge): Arrival {
  const step = steps.find((candidate) => candidate.nodeId === edge.from);
  if (step === undefined) {
    // Quem ainda não tem passo só deixa de rodar se nada mais puder chegar até ele.
    const arrivals = arrivalsAt(run, steps, edge.from);
    const isDiscarded = arrivals.every((arrival) => arrival.kind === "discarded");
    return { kind: isDiscarded ? "discarded" : "open" };
  }
  if (step.status === "refused") return { kind: "discarded" };
  if (step.status !== "done") return { kind: "open" };
  // Os dados foram pela outra saída da Condição.
  if (step.port !== edge.port) return { kind: "discarded" };
  // Sem saída é o código que devolveu `null`: o caminho para aqui.
  return step.output === null ? { kind: "discarded" } : { kind: "delivered", data: step.output };
}

const arrivalsAt = (run: FlowRun, steps: readonly FlowStep[], nodeId: string): Arrival[] =>
  run.diagram.edges.filter((edge) => edge.to === nodeId).map((edge) => arrivalOf(run, steps, edge));

/**
 * Os passos novos que já podem entrar na fila. Um bloco em que dois caminhos se juntam espera os dois
 * chegarem ou serem descartados, e roda uma vez só, com os dados de todos os que chegaram.
 */
export function nextStepsOf(run: FlowRun, steps: readonly FlowStep[]): FlowStep[] {
  const startedIds = new Set(steps.map((step) => step.nodeId));
  return run.diagram.nodes.flatMap((node) => {
    if (startedIds.has(node.id)) return [];
    const arrivals = arrivalsAt(run, steps, node.id);
    if (arrivals.some((arrival) => arrival.kind === "open")) return [];
    const delivered = arrivals.flatMap((arrival) =>
      arrival.kind === "delivered" ? [arrival.data] : [],
    );
    return delivered.length === 0
      ? []
      : [newStep(run.id, node.id, Object.assign({}, ...delivered))];
  });
}

/** Se este passo só pode ser dado com o ok da pessoa. */
export const asksApproval = (run: FlowRun, node: FlowNode) =>
  node.asksFirst || needsMoneyApproval(run.diagram, node.id);
