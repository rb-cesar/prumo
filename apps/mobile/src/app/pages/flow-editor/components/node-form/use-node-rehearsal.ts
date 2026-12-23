import { useEffect, useState } from "react";
import type { FlowData, FlowDiagram } from "trama-engine/editor";
import { useFlowQueries } from "@/queries/flow.queries";

/** Quanto esperar sem mudanças antes de rodar o código. */
const WAIT_MILLISECONDS = 400;

export type NodeRehearsal = { sampleOutput: FlowData | null; error: string | null } | null;

/** O que o código de um Node entrega com os exemplos dele, enquanto a pessoa o escreve. */
export function useNodeRehearsal(
  diagram: FlowDiagram,
  nodeId: string,
  isIncomplete: boolean,
): NodeRehearsal {
  const { rehearse } = useFlowQueries();
  const [result, setResult] = useState<NodeRehearsal>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a função muda a cada desenho
  useEffect(() => {
    if (isIncomplete) return;
    let isStale = false;
    const timer = setTimeout(async () => {
      const outcome = await rehearse(diagram);
      const node = outcome.ok
        ? outcome.data.diagram.nodes.find((candidate) => candidate.id === nodeId)
        : undefined;
      if (isStale || !outcome.ok || node?.type !== "node") return;
      const error = outcome.data.errorByNodeId[nodeId] ?? null;
      setResult({ sampleOutput: node.settings.sampleOutput, error });
    }, WAIT_MILLISECONDS);
    return () => {
      isStale = true;
      clearTimeout(timer);
    };
  }, [diagram, nodeId, isIncomplete]);

  return result;
}
