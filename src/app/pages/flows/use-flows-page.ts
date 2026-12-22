import { useSearchParams } from "react-router-dom";
import { useFlowController } from "@/controllers/flow.controller";

export type FlowsView = "flows" | "runs";

const SUBTITLES: Record<FlowsView, string> = {
  flows: "Diagramas que você monta",
  runs: "O que rodou, o que espera e o que falhou",
};

export function useFlowsPage() {
  const { status } = useFlowController();
  // O que se vê fica no endereço: abrir um fluxo e voltar cai no mesmo lugar.
  const [searchParams, setSearchParams] = useSearchParams();
  const shownView: FlowsView = searchParams.get("view") === "runs" ? "runs" : "flows";
  return {
    state: { status, shownView },
    view: { subtitle: SUBTITLES[shownView] },
    controls: { showView: (view: FlowsView) => setSearchParams({ view }, { replace: true }) },
  };
}
