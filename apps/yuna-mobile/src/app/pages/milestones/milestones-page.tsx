import { Text } from "@/app/components/atoms/text";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Screen } from "@/app/components/molecules/screen";
import { MilestoneFormSheet } from "@/app/components/organisms/milestone-form-sheet";
import { MilestoneCard } from "./milestone-card";
import { useMilestonesPage } from "./use-milestones-page";

/** Os objetivos que juntam tarefas, abertos a partir da tela de tarefas. */
export function MilestonesPage() {
  const { state, view, controls } = useMilestonesPage();

  return (
    <Screen>
      <Screen.Header title="Milestones" onBack={controls.goBack}>
        <Screen.IconButton icon="plus" label="Novo milestone" onPress={controls.openForm} />
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.status === "ready" && view.open.length === 0 ? (
          <EmptyCard
            title="Nenhum milestone aberto"
            hint="Um milestone junta as tarefas de um mesmo objetivo."
          />
        ) : null}
        {view.open.map((card) => (
          <MilestoneCard key={card.id} card={card} />
        ))}
        {view.closed.length === 0 ? null : <Text variant="heading">Fechados</Text>}
        {view.closed.map((card) => (
          <MilestoneCard key={card.id} card={card} />
        ))}
      </Screen.Body>
      {state.isFormOpen ? <MilestoneFormSheet onClose={controls.closeForm} /> : null}
    </Screen>
  );
}
