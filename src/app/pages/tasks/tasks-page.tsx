import { CompleteTaskSheet } from "@/app/components/complete-task-sheet";
import { Icon } from "@/app/components/icon";
import { Segmented } from "@/app/components/segmented";
import { AddTaskSheet } from "@/app/pages/tasks/components/add-task-sheet";
import { TaskDetailSheet } from "@/app/pages/tasks/components/task-detail-sheet";
import { TaskRow } from "@/app/pages/tasks/components/task-row";
import type { TaskScope } from "@/schemas/task.schema";
import type { TaskFilter } from "@/services/task-list.service";
import { useTasksPage } from "./use-tasks-page";

const FILTER_OPTIONS: Array<{ value: TaskFilter; label: string }> = [
  { value: "all", label: "Todas" },
  { value: "money", label: "Com valor" },
  { value: "high", label: "Prioridade alta" },
];

export function TasksPage() {
  const { state, view, completion, controls, actions } = useTasksPage();
  const { openSheet } = state;

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col">
      <header className="app-header">
        <div>
          <div className="app-eyebrow">
            <span>Scrum pessoal</span>
          </div>
          <h1 className="app-title">Tarefas</h1>
          <p className="app-subtitle">{view === null ? " " : `Ciclo ${view.cycleLabel}`}</p>
        </div>
      </header>

      <main className="flex flex-col gap-section px-4 pb-40 pt-1.5">
        {state.status === "loading" ? <p className="text-small text-ink-2">Carregando…</p> : null}

        {state.status === "error" ? (
          <div className="card">
            <div className="empty">
              <strong>Não foi possível carregar as tarefas</strong>
              Feche e abra o app de novo.
            </div>
          </div>
        ) : null}

        {view === null ? null : (
          <>
            <Segmented<TaskScope>
              kind="tabs"
              label="Onde estão as tarefas"
              value={state.scope}
              onChange={controls.setScope}
              options={[
                { value: "cycle", label: "Ciclo", count: view.counts.cycle },
                { value: "backlog", label: "Backlog", count: view.counts.backlog },
              ]}
            />

            {state.scope === "backlog" ? (
              <p className="text-small text-ink-2">
                Tudo que ainda não tem semana marcada. Toque em Puxar para levar uma tarefa ao
                ciclo.
              </p>
            ) : (
              <Segmented
                kind="tabs"
                label="Etapa da tarefa"
                value={state.stage}
                onChange={controls.setStage}
                options={[
                  { value: "todo", label: "A fazer", count: view.counts.todo },
                  { value: "doing", label: "Fazendo", count: view.counts.doing },
                  { value: "done", label: "Feito", count: view.counts.done },
                ]}
              />
            )}

            <fieldset className="chip-row m-0 min-w-0 border-0 p-0">
              <legend className="sr-only">Filtrar tarefas</legend>
              {FILTER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  className="filter-chip"
                  type="button"
                  aria-pressed={state.filter === option.value}
                  onClick={() => controls.setFilter(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </fieldset>

            {view.rows.length === 0 ? (
              <div className="card">
                <div className="empty">
                  <strong>{view.emptyText.title}</strong>
                  {view.emptyText.hint}
                </div>
              </div>
            ) : (
              <div className="card flush list">
                {view.rows.map((row) => (
                  <TaskRow
                    key={row.id}
                    row={row}
                    onToggle={actions.toggleDone}
                    onOpen={controls.openDetail}
                    onPull={state.scope === "backlog" ? actions.pullToCycle : undefined}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {view === null ? null : (
        <button
          className="fab fixed bottom-above-tabs right-4 z-10"
          type="button"
          aria-label="Adicionar"
          onClick={controls.openAddSheet}
        >
          <Icon name="plus" size={26} />
        </button>
      )}

      {openSheet?.kind === "add" ? <AddTaskSheet onClose={controls.closeSheet} /> : null}

      {openSheet?.kind === "detail" ? (
        <TaskDetailSheet
          taskId={openSheet.taskId}
          onChangeStage={(stage) => actions.moveToStage(openSheet.taskId, stage)}
          onPullToCycle={() => actions.pullToCycle(openSheet.taskId)}
          onClose={controls.closeSheet}
        />
      ) : null}

      {/* Por último de propósito: a folha de concluir abre por cima da de detalhes. */}
      {completion === null ? null : (
        <CompleteTaskSheet
          pending={completion.pending}
          today={completion.today}
          onChoose={completion.choose}
          onCancel={completion.cancel}
        />
      )}
    </div>
  );
}
