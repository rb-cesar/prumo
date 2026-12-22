import { useNotice } from "@/app/components/molecules/notice";
import { type FlowRunView, runDays } from "@/app/shared/flow-run-display";
import { FLOW_REFUSAL_TEXTS } from "@/app/shared/flow-texts";
import { useFlowRunController } from "@/controllers/automation.controller";

export function useRunHistory() {
  const { status, recentRuns, today, retry } = useFlowRunController();
  const notice = useNotice();
  return {
    state: { status },
    view: { days: runDays(recentRuns, today), noticeText: notice.text },
    actions: {
      async retry({ failedStepIds }: FlowRunView): Promise<void> {
        const outcome = await retry(failedStepIds);
        if (!outcome.ok) notice.say(FLOW_REFUSAL_TEXTS[outcome.reason]);
      },
    },
  };
}
