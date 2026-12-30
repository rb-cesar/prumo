import type { StepAnswer } from "@prumo/shared/schemas/flow.schema";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useFlowQueries } from "@/queries/flow.queries";
import { approvalsMapper } from "./approvals.mapper";

export function useApprovals(flowId: string | undefined) {
  const flows = useFlowQueries();
  const [errorText, setErrorText] = useState<string | null>(null);
  const runs = flows.waitingRuns.filter(({ run }) => !flowId || run.flowId === flowId);

  return {
    approvals: approvalsMapper.toViews(runs),
    errorText,
    async answer(choice: StepAnswer, stepIds: string[]): Promise<void> {
      const outcome = await flows.answer(choice, stepIds);
      setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason));
    },
  };
}
