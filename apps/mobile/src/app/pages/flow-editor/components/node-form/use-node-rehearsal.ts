import { useEffect, useState } from "react";
import type { FlowData, FlowDiagram } from "trama-engine/editor";
import type { FlowFailure } from "@/app/shared/flow-texts";
import { useFlowQueries } from "@/queries/flow.queries";

/** Quanto esperar sem mudanças antes de rodar o código. */
const WAIT_MILLISECONDS = 400;
/** Quanto esperar para tentar de novo quando a API não responde. */
const RETRY_MILLISECONDS = 5000;

export type NodeRehearsal =
  | { status: "pending" }
  | { status: "failed"; reason: FlowFailure }
  | {
      status: "done";
      sampleOutput: FlowData | null;
      returned: FlowData | null;
      error: string | null;
    };

/** Tudo o que muda o resultado do teste, e só isso: o nome do Node não conta. */
function codeOf(diagram: FlowDiagram, nodeId: string): string {
  const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
  if (node?.type !== "node") return "";
  const { inputs, body, outputs } = node.settings;
  return JSON.stringify([inputs, body, outputs]);
}

/**
 * O que o código de um Node entrega com os exemplos dele, enquanto a pessoa o escreve. Um resultado só
 * aparece para o código que o produziu: enquanto o novo não chega, está calculando.
 */
export function useNodeRehearsal(
  diagram: FlowDiagram,
  nodeId: string,
  isIncomplete: boolean,
): NodeRehearsal {
  const { rehearse } = useFlowQueries();
  const [answer, setAnswer] = useState<{ code: string; result: NodeRehearsal } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const code = codeOf(diagram, nodeId);

  // biome-ignore lint/correctness/useExhaustiveDependencies: só o código pede um teste novo
  useEffect(() => {
    if (isIncomplete) return;
    let isStale = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(async () => {
      const outcome = await rehearse(diagram);
      if (isStale) return;
      if (!outcome.ok) {
        setAnswer({ code, result: { status: "failed", reason: outcome.reason } });
        if (outcome.reason !== "api-unavailable") return;
        retry = setTimeout(() => setAttempt((count) => count + 1), RETRY_MILLISECONDS);
        return;
      }
      const node = outcome.data.diagram.nodes.find((candidate) => candidate.id === nodeId);
      if (node?.type !== "node") return;
      const result: NodeRehearsal = {
        status: "done",
        sampleOutput: node.settings.sampleOutput,
        returned: outcome.data.returnedByNodeId[nodeId] ?? null,
        error: outcome.data.errorByNodeId[nodeId] ?? null,
      };
      setAnswer({ code, result });
    }, WAIT_MILLISECONDS);
    return () => {
      isStale = true;
      clearTimeout(timer);
      clearTimeout(retry);
    };
  }, [code, nodeId, isIncomplete, attempt]);

  return answer?.code === code ? answer.result : { status: "pending" };
}
