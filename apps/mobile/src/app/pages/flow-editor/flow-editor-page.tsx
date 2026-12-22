import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Screen } from "@/app/components/molecules/screen";
import { FlowEditor } from "./components/flow-editor";
import { useFlowEditorPage } from "./use-flow-editor-page";

export function FlowEditorPage() {
  const { state, view } = useFlowEditorPage();
  if (view !== null) return <FlowEditor key={view.flow.id} {...view} />;
  return (
    <Screen>
      <Screen.BackBar title="Fluxo" fallbackPath="/flows" />
      <Screen.Body>
        <Screen.Status status={state.status} />
        {state.status === "ready" ? (
          <EmptyCard title="Este fluxo não existe mais" hint="Volte para a lista de fluxos." />
        ) : null}
      </Screen.Body>
    </Screen>
  );
}
