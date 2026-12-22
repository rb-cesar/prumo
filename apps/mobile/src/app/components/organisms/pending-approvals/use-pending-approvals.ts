import { useNotice } from "@/app/components/molecules/notice";
import { flowRunMapper } from "@/app/shared/flow-run.mapper";
import { flowFailureText } from "@/app/shared/flow-texts";
import { useFlowRunQueries } from "@/queries/flow-run.queries";

export function usePendingApprovals() {
  const { runsAwaitingApproval, today, approve, refuse } = useFlowRunQueries();
  const notice = useNotice();

  /** O pedido some da lista; se não deu, um recado diz por quê. */
  async function answer(give: typeof approve, stepId: string): Promise<void> {
    const outcome = await give(stepId);
    if (!outcome.ok) notice.say(flowFailureText(outcome.reason));
  }

  return {
    view: {
      approvals: runsAwaitingApproval.flatMap((recorded) =>
        flowRunMapper.toApprovals(recorded, today),
      ),
      noticeText: notice.text,
    },
    actions: {
      approve: (stepId: string) => answer(approve, stepId),
      refuse: (stepId: string) => answer(refuse, stepId),
    },
  };
}
