import { useSearchParams } from "react-router-dom";
import { useFlowQueries } from "@/queries/flow.queries";

export type FlowsView = "flows" | "runs" | "connections";

const SUBTITLES: Record<FlowsView, string> = {
  flows: "Diagramas que você monta",
  runs: "O que rodou, o que espera e o que falhou",
  connections: "Os serviços de fora ligados ao Prumo",
};

function isView(value: string | null): value is FlowsView {
  return value !== null && Object.hasOwn(SUBTITLES, value);
}

export function useFlowsPage() {
  const { status } = useFlowQueries();
  // O que se vê fica no endereço: abrir um fluxo e voltar cai no mesmo lugar.
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("view");
  const shownView: FlowsView = isView(requested) ? requested : "flows";
  return {
    state: { status, shownView },
    view: { subtitle: SUBTITLES[shownView] },
    controls: { showView: (view: FlowsView) => setSearchParams({ view }, { replace: true }) },
  };
}
