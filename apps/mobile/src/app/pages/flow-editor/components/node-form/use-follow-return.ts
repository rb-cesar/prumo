import { useEffect, useRef } from "react";
import { type FlowNodeOf, outputsOfReturn } from "trama-engine/editor";
import type { NodeRehearsal } from "./use-node-rehearsal";

type FollowReturn = {
  node: FlowNodeOf<"node">;
  rehearsal: NodeRehearsal;
  onChange: (node: FlowNodeOf<"node">) => void;
  onPendingChange: (isPending: boolean) => void;
};

const same = (first: unknown, second: unknown) => JSON.stringify(first) === JSON.stringify(second);

/**
 * Leva o resultado do teste para o Node da folha. Quando o código muda, a saída passa a ser a que o
 * `return` descreve; um ajuste feito à mão na aba Sai vale até a próxima mudança no código.
 */
export function useFollowReturn({
  node,
  rehearsal,
  onChange,
  onPendingChange,
}: FollowReturn): void {
  const { inputs, body, outputs, sampleOutput } = node.settings;
  const code = JSON.stringify([inputs, body]);
  /** O código para o qual a saída já foi ajustada; o de quando a folha abriu não é ajustado. */
  const followed = useRef(code);
  const isPending = rehearsal.status === "pending";

  // biome-ignore lint/correctness/useExhaustiveDependencies: as funções mudam a cada desenho
  useEffect(() => onPendingChange(isPending), [isPending]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: só um resultado novo muda o Node
  useEffect(() => {
    if (rehearsal.status !== "done") return;
    const { returned } = rehearsal;
    const isNewCode = followed.current !== code && returned !== null;
    const nextOutputs = isNewCode ? outputsOfReturn(outputs, returned) : outputs;
    if (isNewCode) followed.current = code;
    // Com a saída ajustada, o próximo teste é quem diz o que sai.
    const nextSample = same(nextOutputs, outputs) ? rehearsal.sampleOutput : sampleOutput;
    if (same(nextOutputs, outputs) && same(nextSample, sampleOutput)) return;
    onChange({
      ...node,
      settings: { ...node.settings, outputs: nextOutputs, sampleOutput: nextSample },
    });
  }, [rehearsal]);
}
