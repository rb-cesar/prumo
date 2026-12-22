import { useReactFlow } from "@xyflow/react";
import type { InspectedDiagram } from "@/controllers/flow.controller";
import { FIT_VIEW } from "../flow-canvas";
import { useTestLights } from "./use-test-lights";

/** O teste de um diagrama pronto: mostra tudo, acende o caminho e conta como terminou. */
export function useFlowTest(say: (text: string) => void) {
  const viewport = useReactFlow();
  const { litIds, isRunning, start, clear } = useTestLights();
  return {
    litIds,
    isRunning,
    clear,
    start({ rehearsal, blocks }: InspectedDiagram): void {
      void viewport.fitView({ ...FIT_VIEW, duration: 200 });
      const hasDecision = blocks.some((block) => block.ports.includes("yes"));
      start(rehearsal, () =>
        say(`Teste concluído${hasDecision ? " pelo caminho do sim" : ""}. Nada foi gravado.`),
      );
    },
  };
}
