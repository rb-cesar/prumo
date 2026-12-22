import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FLOW_REFUSAL_TEXTS } from "@/app/shared/flow-texts";
import { type Flow, useFlowController } from "@/controllers/flow.controller";

export type FlowSettingsSheetProps = { flow: Flow; onClose: () => void };

export function useFlowSettingsSheet({ flow, onClose }: FlowSettingsSheetProps) {
  const flows = useFlowController();
  const navigate = useNavigate();
  const [name, setName] = useState(flow.name);
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    view: { name, errorText },
    actions: {
      setName,
      async save(): Promise<void> {
        const outcome = await flows.rename(flow.id, name);
        if (outcome.ok) onClose();
        else setErrorText(FLOW_REFUSAL_TEXTS[outcome.reason]);
      },
      async remove(): Promise<void> {
        await flows.remove(flow.id);
        navigate("/flows", { replace: true });
      },
    },
  };
}
