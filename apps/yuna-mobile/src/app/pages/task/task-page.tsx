import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Screen } from "@/app/components/molecules/screen";
import { TaskFormSheet } from "@/app/components/organisms/task-form-sheet";
import { TaskCard } from "@/app/components/organisms/task-list";
import { useTaskPage } from "./use-task-page";

export function TaskPage() {
  const { state, view, controls, actions } = useTaskPage();

  return (
    <Screen>
      <Screen.Header title={view?.milestoneTitle ?? "Tarefa"} onBack={controls.goBack} />
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.status === "ready" && view === null ? (
          <EmptyCard title="Esta tarefa não existe mais" hint="Volte para a lista." />
        ) : null}
        {view === null ? null : (
          <>
            <TaskCard row={view.row} onToggle={() => void actions.toggleClosed()} />
            {state.errorText === null ? null : <Text variant="danger">{state.errorText}</Text>}
            <Button variant="secondary" label="Editar" onPress={controls.openForm} />
            <Button
              label={view.row.isClosed ? "Reabrir tarefa" : "Concluir tarefa"}
              onPress={() => void actions.toggleClosed()}
            />
          </>
        )}
      </Screen.Body>
      {view !== null && state.isFormOpen ? (
        <TaskFormSheet task={view.task} onClose={controls.closeForm} onRemoved={controls.goBack} />
      ) : null}
    </Screen>
  );
}
