import { Icon } from "@/app/components/atoms/icon";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { ListRow } from "@/app/components/molecules/list-row";
import { OptionChips } from "@/app/components/molecules/option-chips";
import { Screen } from "@/app/components/molecules/screen";
import { Section } from "@/app/components/molecules/section";
import { Segmented } from "@/app/components/molecules/segmented";
import { MilestoneFormSheet } from "@/app/components/organisms/milestone-form-sheet";
import { TaskFormSheet } from "@/app/components/organisms/task-form-sheet";
import { TaskList } from "@/app/components/organisms/task-list";
import { MilestoneCard } from "@/app/pages/tasks/components/milestone-card";
import { FILTER_OPTIONS, type TasksView, useTasksPage } from "./use-tasks-page";

const VIEW_OPTIONS: Array<{ value: TasksView; label: string }> = [
  { value: "milestones", label: "Milestones" },
  { value: "all", label: "Todas as tarefas" },
];

export function TasksPage() {
  const { state, view, controls } = useTasksPage();

  return (
    <Screen>
      <Screen.Header title="Tarefas" subtitle={view?.subtitle ?? null}>
        <Screen.IconButton icon="plus" label="Nova tarefa" onClick={controls.openTaskForm} />
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} />
        {view === null ? null : (
          <>
            <Segmented
              kind="tabs"
              label="O que mostrar"
              options={VIEW_OPTIONS}
              value={state.shownView}
              onChange={controls.showView}
            />

            {state.shownView === "milestones" ? (
              <>
                <div className="stack">
                  {view.openMilestones.length === 0 ? (
                    <EmptyCard
                      title="Nenhum milestone aberto"
                      hint="Um milestone junta as tarefas de um mesmo objetivo."
                    />
                  ) : null}
                  {view.openMilestones.map((card) => (
                    <MilestoneCard key={card.id} card={card} />
                  ))}
                  <button
                    className="card flush text-left"
                    type="button"
                    onClick={() => controls.showFilter("loose")}
                  >
                    <ListRow>
                      <ListRow.Text title="Sem milestone" detail={view.looseText} />
                      <Icon name="chevronRight" size={22} />
                    </ListRow>
                  </button>
                  <button
                    className="btn btn-secondary btn-block"
                    type="button"
                    onClick={controls.openMilestoneForm}
                  >
                    <Icon name="plus" size={20} />
                    Novo milestone
                  </button>
                </div>
                {view.closedMilestones.length === 0 ? null : (
                  <Section>
                    <Section.Title title="Fechados">
                      <Section.Count value={view.closedMilestones.length} />
                    </Section.Title>
                    <div className="stack">
                      {view.closedMilestones.map((card) => (
                        <MilestoneCard key={card.id} card={card} />
                      ))}
                    </div>
                  </Section>
                )}
              </>
            ) : (
              <>
                <OptionChips
                  label="Filtrar tarefas"
                  options={FILTER_OPTIONS}
                  value={state.filter}
                  onChange={controls.showFilter}
                />
                <TaskList rows={view.rows} emptyText={view.emptyText} />
              </>
            )}
          </>
        )}
      </Screen.Body>

      {state.openSheet === "task" ? <TaskFormSheet onClose={controls.closeSheet} /> : null}
      {state.openSheet === "milestone" ? (
        <MilestoneFormSheet onClose={controls.closeSheet} />
      ) : null}
    </Screen>
  );
}
