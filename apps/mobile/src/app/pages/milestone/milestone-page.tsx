import { FormError } from "@/app/components/atoms/form-error";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Screen, useGoBack } from "@/app/components/molecules/screen";
import { Section } from "@/app/components/molecules/section";
import { MilestoneFormSheet } from "@/app/components/organisms/milestone-form-sheet";
import { TaskFormSheet } from "@/app/components/organisms/task-form-sheet";
import { TaskList } from "@/app/components/organisms/task-list";
import { useMilestonePage } from "./use-milestone-page";

export function MilestonePage() {
  const { state, view, controls, actions } = useMilestonePage();
  const goBack = useGoBack("/tasks");

  return (
    <Screen>
      <Screen.BackBar title="Milestone" fallbackPath="/tasks">
        {view === null ? null : (
          <Screen.IconButton
            icon="pencil"
            label="Editar milestone"
            onClick={controls.openEditForm}
          />
        )}
      </Screen.BackBar>
      <Screen.Body>
        <Screen.Status status={state.status} />
        {state.status === "ready" && view === null ? (
          <EmptyCard title="Este milestone não existe mais" hint="Volte para a lista de tarefas." />
        ) : null}
        {view === null ? null : (
          <>
            <div>
              <h1 className="app-title">{view.title}</h1>
              <p className="app-subtitle">{view.summaryText}</p>
            </div>
            {view.money.map((group) => (
              <dl key={group.key} className="tiles">
                {group.tiles.map((tile) => (
                  <div key={tile.label} className="tile" data-open={tile.isOpen}>
                    <dt>{tile.label}</dt>
                    <dd>{tile.text}</dd>
                  </div>
                ))}
              </dl>
            ))}
            <Section>
              <Section.Title title="Abertas">
                <Section.Count value={view.openRows.length} />
              </Section.Title>
              <TaskList
                rows={view.openRows}
                emptyText={{ title: "Nenhuma tarefa aberta", hint: "Crie uma no botão abaixo." }}
              />
            </Section>
            <button
              className="btn btn-secondary btn-block"
              type="button"
              onClick={controls.openTaskForm}
            >
              Nova tarefa neste milestone
            </button>
            <Section>
              <Section.Title title="Fechadas">
                <Section.Count value={view.closedRows.length} />
              </Section.Title>
              <TaskList
                rows={view.closedRows}
                emptyText={{ title: "Nada fechado ainda", hint: "Feche tocando no círculo." }}
              />
            </Section>
            <button
              className="btn btn-secondary btn-block"
              type="button"
              onClick={() => void actions.toggleClosed()}
            >
              {view.isClosed ? "Reabrir milestone" : "Fechar milestone"}
            </button>
            <FormError text={state.errorText} />
          </>
        )}
      </Screen.Body>

      {view !== null && state.openSheet === "task" ? (
        <TaskFormSheet
          startingWith={{ milestoneId: view.milestone.id }}
          onClose={controls.closeSheet}
        />
      ) : null}
      {view !== null && state.openSheet === "edit" ? (
        <MilestoneFormSheet
          milestone={view.milestone}
          onClose={controls.closeSheet}
          onRemoved={goBack}
        />
      ) : null}
    </Screen>
  );
}
