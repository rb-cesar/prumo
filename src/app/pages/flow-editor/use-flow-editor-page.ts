import { useParams } from "react-router-dom";
import { joinedStatus } from "@/app/shared/screen-status";
import { useFlowController } from "@/controllers/flow.controller";
import { useMilestoneController } from "@/controllers/milestone.controller";

export function useFlowEditorPage() {
  const { flowId = "" } = useParams();
  const flows = useFlowController();
  const { status: milestoneStatus, milestones } = useMilestoneController();
  const status = joinedStatus(flows.status, milestoneStatus);
  const flow = flows.flowOf(flowId);

  return {
    state: { status },
    /** `null` enquanto carrega, se não carregou ou se o fluxo não existe. */
    view: status !== "ready" || flow === null ? null : { flow, milestones },
  };
}
