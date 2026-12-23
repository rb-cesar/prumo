import { Link } from "react-router-dom";
import { Screen } from "@/app/components/molecules/screen";
import { Section } from "@/app/components/molecules/section";
import { PendingApprovals } from "@/app/components/organisms/pending-approvals";
import { TaskFormSheet } from "@/app/components/organisms/task-form-sheet";
import { TaskList } from "@/app/components/organisms/task-list";
import { RecentActivity } from "./components/recent-activity";
import { useTodayPage } from "./use-today-page";

export function TodayPage() {
  const { state, view, controls } = useTodayPage();

  return (
    <Screen>
      <Screen.Header title="Hoje" subtitle={view?.dateText ?? null} hasBrand>
        <Screen.IconButton icon="plus" label="Nova tarefa" onClick={controls.openForm} />
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} />
        {view === null ? null : (
          <>
            <Link className="allowance" to="/money">
              <span>Pode gastar hoje</span>
              <strong>{view.allowanceText}</strong>
            </Link>
            <PendingApprovals />
            <RecentActivity items={view.activity} />
            <Section>
              <Section.Title title="Para hoje" />
              <TaskList
                rows={view.rows}
                emptyText={{
                  title: "Nada para hoje",
                  hint: "Aqui aparecem as tarefas com prazo de hoje e as atrasadas.",
                }}
              />
            </Section>
          </>
        )}
      </Screen.Body>
      {state.isFormOpen ? <TaskFormSheet onClose={controls.closeForm} /> : null}
    </Screen>
  );
}
