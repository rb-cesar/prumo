import type { ComponentType } from "react";
import { Screen } from "@/app/components/molecules/screen";
import { Segmented } from "@/app/components/molecules/segmented";
import { ConnectionList } from "./components/connection-list";
import { FlowList } from "./components/flow-list";
import { RunHistory } from "./components/run-history";
import { type FlowsView, useFlowsPage } from "./use-flows-page";

const VIEWS: Record<FlowsView, { label: string; Content: ComponentType }> = {
  flows: { label: "Fluxos", Content: FlowList },
  runs: { label: "Execuções", Content: RunHistory },
  connections: { label: "Conexões", Content: ConnectionList },
};

export function FlowsPage() {
  const { state, view, controls } = useFlowsPage();
  const { Content } = VIEWS[state.shownView];
  return (
    <Screen>
      <Screen.Header title="TramaFlow" subtitle={view.subtitle} />
      <Screen.Body>
        <Segmented
          kind="tabs"
          label="O que ver"
          value={state.shownView}
          onChange={controls.showView}
          options={Object.entries(VIEWS).map(([value, { label }]) => ({
            value: value as FlowsView,
            label,
          }))}
        />
        <Screen.Status status={state.status} />
        {state.status === "ready" ? <Content /> : null}
      </Screen.Body>
    </Screen>
  );
}
