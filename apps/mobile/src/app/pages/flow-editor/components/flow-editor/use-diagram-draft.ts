import { SerialQueue } from "@prumo/shared/helpers/serial-queue";
import type { RehearseFlowResponse } from "@prumo/shared/schemas/flow.schema";
import { useEffect, useRef, useState } from "react";
import { adoptSamples, type Flow, type FlowDiagram } from "trama-engine/editor";
import type { FlowFailure } from "@/app/shared/flow-texts";
import { useFlowQueries } from "@/queries/flow.queries";

/** Quanto esperar sem mudanças antes de ensaiar os scripts e guardar. */
const SETTLE_MILLISECONDS = 400;
/** Quanto esperar para tentar de novo quando a API não responde. */
const RETRY_MILLISECONDS = 5000;
const HISTORY_LIMIT = 40;

export type SettledDraft =
  | ({ ok: true } & RehearseFlowResponse)
  | { ok: false; reason: FlowFailure };

/**
 * O diagrama enquanto a pessoa mexe nele. Cada mudança entra na hora; pouco depois da última, os scripts
 * são ensaiados com os dados de exemplo e o diagrama é guardado sozinho. `onFail` diz que não deu.
 */
export function useDiagramDraft(flow: Flow, onFail: (reason: FlowFailure) => void) {
  const { rehearse, saveDiagram, keepDiagram } = useFlowQueries();
  const [diagram, setDiagram] = useState(flow.diagram);
  const [history, setHistory] = useState<FlowDiagram[]>([]);
  const [errorByNodeId, setErrorByNodeId] = useState<Record<string, string>>({});
  const [failedCount, setFailedCount] = useState(0);
  /** Um guardar de cada vez: o mais antigo nunca chega depois do mais novo. */
  const [queue] = useState(() => new SerialQueue());
  /** O mais novo, para quem continua depois de uma espera. */
  const latest = useRef(flow.diagram);
  const rehearsed = useRef<RehearseFlowResponse | null>(null);
  const savedDiagram = useRef(flow.diagram);

  function adopt(next: FlowDiagram): void {
    latest.current = next;
    setDiagram(next);
  }

  async function settleNow(): Promise<SettledDraft> {
    const draft = latest.current;
    if (draft !== rehearsed.current?.diagram) {
      const rehearsal = await rehearse(draft);
      if (!rehearsal.ok) return rehearsal;
      setErrorByNodeId(rehearsal.data.errorByNodeId);
      if (latest.current !== draft) {
        // Mudou no meio do ensaio: aproveita o que dá e deixa a mudança nova para a próxima vez.
        adopt(adoptSamples(latest.current, rehearsal.data.diagram));
        return { ok: true, ...rehearsal.data, diagram: latest.current };
      }
      rehearsed.current = rehearsal.data;
      adopt(rehearsal.data.diagram);
    }
    const settled = rehearsed.current;
    if (settled.diagram !== savedDiagram.current) {
      const saving = await saveDiagram(flow.id, settled.diagram);
      if (!saving.ok) return saving;
      savedDiagram.current = settled.diagram;
    }
    return { ok: true, ...settled };
  }

  /** Ensaia e guarda o que ainda não foi guardado. Devolve o diagrama e os erros como ficaram. */
  const settle = () => queue.add(settleNow);

  async function settleByItself(): Promise<void> {
    const outcome = await settle();
    if (outcome.ok) {
      setFailedCount(0);
      return;
    }
    if (failedCount === 0) onFail(outcome.reason);
    if (outcome.reason === "api-unavailable") setFailedCount((count) => count + 1);
  }

  const settleLatest = useRef(settleByItself);
  useEffect(() => {
    settleLatest.current = settleByItself;
  });

  useEffect(() => {
    if (diagram === savedDiagram.current && diagram === rehearsed.current?.diagram) return;
    const wait = failedCount === 0 ? SETTLE_MILLISECONDS : RETRY_MILLISECONDS;
    const timer = setTimeout(() => void settleLatest.current(), wait);
    return () => clearTimeout(timer);
  }, [diagram, failedCount]);

  // Sair da tela logo depois de mudar algo também guarda, e voltar logo já mostra a mudança.
  const keepLatest = useRef(() => {});
  useEffect(() => {
    keepLatest.current = () => keepDiagram(flow.id, latest.current);
  });
  useEffect(
    () => () => {
      if (latest.current === savedDiagram.current) return;
      keepLatest.current();
      void settleLatest.current();
    },
    [],
  );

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
