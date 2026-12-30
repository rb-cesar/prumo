import { useState } from "react";
import type { Flow } from "trama-engine/editor";
import { useGoBack } from "@/app/components/molecules/screen";
import { flowFailureText } from "@/app/shared/flow-texts";
import { useFlowQueries } from "@/queries/flow.queries";

export type FlowSettingsSheetProps = { flow: Flow; onClose: () => void };

export function useFlowSettingsSheet({ flow, onClose }: FlowSettingsSheetProps) {
  const flows = useFlowQueries();
  const goBack = useGoBack("/flows");
  const [name, setName] = useState(flow.name);
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    view: { name, errorText },
    actions: {
      setName,
      async save(): Promise<void> {
        const outcome = await flows.rename(flow.id, name);
        if (outcome.ok) onClose();
        else setErrorText(flowFailureText(outcome.reason));
      },
      async remove(): Promise<void> {
        const outcome = await flows.remove(flow.id);
        if (!outcome.ok) {
          setErrorText(flowFailureText(outcome.reason));
          return;
        }
        // Volta em vez de abrir a lista de novo: senão o próximo voltar não mudaria de tela.
        goBack();
      },
    },
  };
}
