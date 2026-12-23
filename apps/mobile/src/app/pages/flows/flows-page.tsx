import { Screen } from "@/app/components/molecules/screen";
import { Segmented } from "@/app/components/molecules/segmented";
import { FlowList } from "./components/flow-list";
import { RunHistory } from "./components/run-history";
import { useFlowsPage } from "./use-flows-page";

export function FlowsPage() {
  const { state, view, controls } = useFlowsPage();
  return (
    <Screen>
      <Screen.Header title="TramaFlow" subtitle={view.subtitle} />
      <Screen.Body>
        <Segmented
          kind="tabs"
          label="O que ver"
          value={state.shownView}
          onChange={controls.showView}
          options={[
            { value: "flows", label: "Fluxos" },
            { value: "runs", label: "Execuções" },
          ]}
        />
        <Screen.Status status={state.status} />
        {state.status === "ready" ? (
          state.shownView === "flows" ? (
            <FlowList />
          ) : (
            <RunHistory />
          )
        ) : null}
      </Screen.Body>
    </Screen>
  );
}
