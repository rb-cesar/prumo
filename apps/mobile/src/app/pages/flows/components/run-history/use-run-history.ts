import { useNotice } from "@/app/components/molecules/notice";
import { type FlowRunView, flowRunMapper } from "@/app/shared/flow-run.mapper";
import { flowFailureText } from "@/app/shared/flow-texts";
import { useFlowRunQueries } from "@/queries/flow-run.queries";

export function useRunHistory() {
  const { status, recentRuns, today, retry } = useFlowRunQueries();
  const notice = useNotice();
  return {
    state: { status },
    view: { days: flowRunMapper.toDays(recentRuns, today), noticeText: notice.text },
    actions: {
      async retry({ failedStepIds }: FlowRunView): Promise<void> {
        const outcome = await retry(failedStepIds);
        if (!outcome.ok) notice.say(flowFailureText(outcome.reason));
      },
    },
  };
}
