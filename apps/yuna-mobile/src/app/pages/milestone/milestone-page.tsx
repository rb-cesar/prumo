import { Button } from "@/app/components/atoms/button";
import { ProgressBar } from "@/app/components/atoms/progress-bar";
import { Text } from "@/app/components/atoms/text";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Screen } from "@/app/components/molecules/screen";
import { MilestoneFormSheet } from "@/app/components/organisms/milestone-form-sheet";
import { TaskFormSheet } from "@/app/components/organisms/task-form-sheet";
import { TaskList } from "@/app/components/organisms/task-list";
import { useMilestonePage } from "./use-milestone-page";

export function MilestonePage() {
  const { state, view, controls, actions } = useMilestonePage();

  return (
    <Screen>
      <Screen.Header
        title={view?.card.title ?? "Milestone"}
        subtitle={view?.card.detail ?? null}
        onBack={controls.goBack}
      >
        {view === null ? null : (
          <Screen.IconButton
            icon="edit-2"
            label="Editar milestone"
            onPress={controls.openEditForm}
          />
        )}
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.status === "ready" && view === null ? (
          <EmptyCard title="Este milestone não existe mais" hint="Volte para a lista." />
        ) : null}
        {view === null ? null : (
          <>
            <ProgressBar progress={view.card.progress} />
            {view.card.toPay === null ? null : (
              <Text variant="strong" className="text-expense">
                {view.card.toPay}
              </Text>
            )}
            {view.card.toReceive === null ? null : (
              <Text variant="strong" className="text-accent">
                {view.card.toReceive}
              </Text>
            )}
            <TaskList rows={view.rows} />
            <Button
              variant="secondary"
              label="Nova tarefa neste milestone"
              onPress={controls.openTaskForm}
            />
            <Button
              variant="secondary"
              label={view.isClosed ? "Reabrir milestone" : "Concluir milestone"}
              onPress={() => void actions.toggleClosed()}
            />
            {state.errorText === null ? null : <Text variant="danger">{state.errorText}</Text>}
          </>
        )}
      </Screen.Body>
      {view !== null && state.openSheet === "task" ? (
        <TaskFormSheet milestoneId={view.milestone.id} onClose={controls.closeSheet} />
      ) : null}
      {view !== null && state.openSheet === "edit" ? (
        <MilestoneFormSheet
          milestone={view.milestone}
          onClose={controls.closeSheet}
          onRemoved={controls.goBack}
        />
      ) : null}
    </Screen>
  );
}
