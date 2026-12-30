/*
 * "Executar fluxo": quem pode começar na hora roda de verdade; os outros são só testados. O caminho
 * acende um card de cada vez.
 */

import { useEffect, useState } from "react";
import type { FlowDiagram } from "trama-engine/editor";
import { useFlowQueries } from "@/queries/flow.queries";
import type { ExecutedStep } from "./flow-view.mapper";

const STEP_MS = 450;
/** Quando olhar de novo uma execução que ainda anda. */
const LOOK_AGAIN_MS = [1500, 4000, 9000];

const STATUS: Record<string, ExecutedStep["status"]> = {
  done: "done",
  failed: "failed",
  waiting: "waiting",
  "needs-approval": "waiting",
};

export function useExecution(flowId: string) {
  const flows = useFlowQueries();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [tested, setTested] = useState<ExecutedStep[] | null>(null);
  const [shown, setShown] = useState(0);

  const run =
    startedAt === null
      ? null
      : flows.recentRuns.find(
          ({ run }) => run.flowId === flowId && Date.parse(run.startedAt) >= startedAt,
        );
  const steps: ExecutedStep[] =
    tested ??
    (run?.steps ?? []).map(({ step }) => ({
      nodeId: step.nodeId,
      status: STATUS[step.status] ?? null,
      output: step.output,
      port: step.port,
    }));

  useEffect(() => {
    if (shown >= steps.length) return;
    const timer = setTimeout(() => setShown(shown + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [shown, steps.length]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: só quando começa uma execução nova.
  useEffect(() => {
    if (startedAt === null || tested !== null) return;
    const timers = LOOK_AGAIN_MS.map((delay) => setTimeout(flows.reload, delay));
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [startedAt, tested]);

  const clear = () => {
    setStartedAt(null);
    setTested(null);
    setShown(0);
  };

  return {
    steps: steps.slice(0, shown),
    clear,
    /** O relógio do servidor e o do celular não andam juntos: uma folga. */
    async run(): Promise<{ ok: boolean; reason?: string }> {
      clear();
      setStartedAt(Date.now() - 60_000);
      return flows.run(flowId);
    },
    async test(diagram: FlowDiagram): Promise<{ ok: boolean; reason?: string }> {
      clear();
      const outcome = await flows.rehearse(diagram);
      if (!outcome.ok) return outcome;
      const failed = outcome.data.errorByNodeId;
      setTested(
        outcome.data.steps.map((step) => ({
          nodeId: step.nodeId,
          status: step.error || failed[step.nodeId] ? "failed" : "done",
          output: step.output,
          port: step.port,
        })),
      );
      return { ok: true };
    },
  };
}
