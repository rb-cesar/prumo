/*
 * O passo que está sendo mexido: grava sozinho um instante depois de cada mudança e ao sair, e o
 * teste roda com o que está na tela.
 */

import { useEffect, useRef, useState } from "react";
import {
  type FlowDiagram,
  type FlowNode,
  type RehearsedDiagram,
  removeStep,
  replaceBlock,
} from "trama-engine/editor";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useFlowQueries } from "@/queries/flow.queries";
import { rehearseStep } from "./rehearse-step";

const SAVE_AFTER_MS = 900;

export function useStepDraft(flowId: string, nodeId: string) {
  const flows = useFlowQueries();
  const [draft, setDraft] = useState<FlowNode | null>(null);
  const [result, setResult] = useState<RehearsedDiagram | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const diagram: FlowDiagram | null = flows.detailOf(flowId)?.diagram ?? null;
  const saved = diagram?.nodes.find((node) => node.id === nodeId) ?? null;
  const node = draft ?? saved;

  // O que os gravadores atrasados leem: sempre o último desenho e o último rascunho.
  const latest = useRef({ diagram, draft });
  latest.current = { diagram, draft };
  const dirty = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());

  async function commit(): Promise<void> {
    const { diagram: current, draft: changed } = latest.current;
    if (current === null) return;
    dirty.current = false;
    const wanted = changed === null ? current : replaceBlock(current, changed);
    const tested = await rehearseStep(flows.rehearse, wanted, nodeId);
    if (tested.ok) {
      setResult(tested.result);
      setDraft((now) => (now === changed && changed !== null ? tested.node : now));
    }
    // Um código recém-posto ainda não foi testado: grava o teste, senão o fluxo não liga.
    const before = current.nodes.find((other) => other.id === nodeId);
    const isUntested =
      before?.type === "node" && before.settings.inputs.every(({ example }) => example === null);
    if (changed === null && !(isUntested && tested.ok)) {
      setErrorText(tested.ok ? null : failureMapper.toText(tested.reason));
      return;
    }
    // Sem o teste (sem internet no código), grava o que foi escrito.
    const outcome = await flows.edit(flowId, { diagram: tested.ok ? tested.diagram : wanted });
    setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason));
  }

  function run(): Promise<void> {
    setIsRunning(true);
    queue.current = queue.current.then(commit).finally(() => setIsRunning(false));
    return queue.current;
  }

  const runLatest = useRef(run);
  runLatest.current = run;
  const isLoaded = saved !== null;

  // Ao abrir, um teste para mostrar o que chega e o que sai.
  useEffect(() => {
    if (isLoaded) void runLatest.current();
  }, [isLoaded]);

  useEffect(() => {
    if (draft === null || !dirty.current) return;
    const timer = setTimeout(() => void runLatest.current(), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(
    () => () => {
      if (dirty.current) void runLatest.current();
    },
    [],
  );

  return {
    status: flows.status,
    diagram: diagram !== null && node !== null ? replaceBlock(diagram, node) : diagram,
    node,
    result,
    errorText,
    isRunning,
    reload: flows.reload,
    change(next: FlowNode): void {
      dirty.current = true;
      setDraft(next);
    },
    run,
    /** Tira o passo do desenho, depois do que ainda está gravando; os vizinhos se ligam. */
    async remove(): Promise<boolean> {
      dirty.current = false;
      // A tela segue mostrando o passo até sair.
      setDraft(node);
      let isRemoved = false;
      queue.current = queue.current.then(async () => {
        const current = latest.current.diagram;
        if (current === null) return;
        const outcome = await flows.edit(flowId, { diagram: removeStep(current, nodeId) });
        isRemoved = outcome.ok;
        if (!outcome.ok) setErrorText(failureMapper.toText(outcome.reason));
      });
      await queue.current;
      return isRemoved;
    },
  };
}
