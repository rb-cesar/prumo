import { useNotice } from "@/app/components/molecules/notice";
import { approvalViews } from "@/app/shared/flow-run-display";
import { FLOW_REFUSAL_TEXTS } from "@/app/shared/flow-texts";
import { useFlowRunController } from "@/controllers/automation.controller";

export function usePendingApprovals() {
  const { runsAwaitingApproval, today, approve, refuse } = useFlowRunController();
  const notice = useNotice();

  /** O pedido some da lista; se não deu, um recado diz por quê. */
  async function answer(give: typeof approve, stepId: string): Promise<void> {
    const outcome = await give(stepId);
    if (!outcome.ok) notice.say(FLOW_REFUSAL_TEXTS[outcome.reason]);
  }

  return {
    view: {
      approvals: runsAwaitingApproval.flatMap((recorded) => approvalViews(recorded, today)),
      noticeText: notice.text,
    },
    actions: {
      approve: (stepId: string) => answer(approve, stepId),
      refuse: (stepId: string) => answer(refuse, stepId),
    },
  };
}
