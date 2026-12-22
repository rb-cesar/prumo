import { Chip } from "@/app/components/atoms/chip";
import { FormError } from "@/app/components/atoms/form-error";
import { Icon } from "@/app/components/atoms/icon";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Screen, useGoBack } from "@/app/components/molecules/screen";
import { TaskFormSheet } from "@/app/components/organisms/task-form-sheet";
import { TaskHistory } from "@/app/pages/task/components/task-history";
import { useTaskPage } from "./use-task-page";

export function TaskPage() {
  const { state, view, controls, actions } = useTaskPage();
  const goBack = useGoBack("/tasks");

  return (
    <Screen>
      <Screen.BackBar title={view?.milestoneTitle ?? "Tarefa"} fallbackPath="/tasks" />
      <Screen.Body>
        <Screen.Status status={state.status} />
        {state.status === "ready" && view === null ? (
          <EmptyCard title="Esta tarefa não existe mais" hint="Volte para a lista de tarefas." />
        ) : null}
        {view === null ? null : (
          <>
            <div>
              <div className="chip-row mb-2">
                {view.chips.map((chip) => (
                  <Chip key={chip.text} {...chip} />
                ))}
              </div>
              <h1 className="app-title">{view.title}</h1>
            </div>
            <dl className="card flush list">
              {view.facts.map((fact) => (
                <div key={fact.label} className="fact">
                  <Icon name={fact.icon} />
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
            <FormError text={state.errorText} />
            <TaskHistory taskId={view.task.id} today={view.today} />
          </>
        )}
      </Screen.Body>

      {view === null ? null : (
        <Screen.ActionBar>
          <button className="btn btn-secondary grow" type="button" onClick={controls.openForm}>
            <Icon name="pencil" />
            Editar
          </button>
          <button
            className="btn btn-primary grow"
            type="button"
            onClick={() => void actions.toggleClosed()}
          >
            {view.isClosed ? "Reabrir tarefa" : "Fechar tarefa"}
          </button>
        </Screen.ActionBar>
      )}
      {view !== null && state.isFormOpen ? (
        <TaskFormSheet task={view.task} onClose={controls.closeForm} onRemoved={goBack} />
      ) : null}
    </Screen>
  );
}
