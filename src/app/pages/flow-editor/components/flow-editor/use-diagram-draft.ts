import { useCallback, useEffect, useRef, useState } from "react";
import { type Flow, type FlowDiagram, useFlowController } from "@/controllers/flow.controller";
import { useFlowEditingController } from "@/controllers/flow-editing.controller";

/** Quanto esperar sem mudanças antes de ensaiar os scripts e guardar. */
const SETTLE_MILLISECONDS = 400;
const HISTORY_LIMIT = 40;

type Rehearsed = Awaited<ReturnType<ReturnType<typeof useFlowEditingController>["rehearse"]>>;

/**
 * O diagrama enquanto a pessoa mexe nele. Cada mudança entra na hora; pouco depois da última, os scripts
 * são ensaiados com os dados de exemplo e o diagrama é guardado sozinho.
 */
export function useDiagramDraft(flow: Flow) {
  const editing = useFlowEditingController();
  const { saveDiagram } = useFlowController();
  const [diagram, setDiagram] = useState(flow.diagram);
  const [history, setHistory] = useState<FlowDiagram[]>([]);
  const [errorByNodeId, setErrorByNodeId] = useState<Rehearsed["errorByNodeId"]>({});
  /** O mais novo, para quem continua depois de uma espera. */
  const latest = useRef(flow.diagram);
  const settled = useRef<Rehearsed | null>(null);

  const adopt = useCallback((next: FlowDiagram) => {
    latest.current = next;
    setDiagram(next);
  }, []);

  /** Ensaia e guarda o que ainda não foi guardado. Devolve o diagrama e os erros como ficaram. */
  const settle = useCallback(async (): Promise<Rehearsed> => {
    const draft = latest.current;
    if (draft === settled.current?.diagram) return settled.current;
    const rehearsed = await editing.rehearse(draft);
    setErrorByNodeId(rehearsed.errorByNodeId);
    if (latest.current !== draft) {
      // Mudou no meio do ensaio: aproveita o que dá e deixa a mudança nova para a próxima vez.
      adopt(editing.adoptSamples(latest.current, rehearsed.diagram));
      return { ...rehearsed, diagram: latest.current };
    }
    settled.current = rehearsed;
    adopt(rehearsed.diagram);
    await saveDiagram(flow.id, rehearsed.diagram);
    return rehearsed;
  }, [editing, saveDiagram, flow.id, adopt]);

  const settleLatest = useRef(settle);
  useEffect(() => {
    settleLatest.current = settle;
  });

  useEffect(() => {
    if (diagram === settled.current?.diagram) return;
    const timer = setTimeout(() => void settleLatest.current(), SETTLE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [diagram]);

  // Sair da tela logo depois de mudar algo também guarda.
  useEffect(() => () => void settleLatest.current(), []);

  return {
    diagram,
    errorByNodeId,
    settle,
    change(next: FlowDiagram): void {
      setHistory((past) => [...past, latest.current].slice(-HISTORY_LIMIT));
      adopt(next);
    },
    /** Uma mudança que não vale um "desfazer", como cada letra do código. */
    changeQuietly: adopt,
    canUndo: history.length > 0,
    undo(): void {
      const previous = history.at(-1);
      if (previous === undefined) return;
      setHistory((past) => past.slice(0, -1));
      adopt(previous);
    },
  };
}
