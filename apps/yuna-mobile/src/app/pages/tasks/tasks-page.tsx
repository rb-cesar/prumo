import { View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Text } from "@/app/components/atoms/text";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { MoneySummary } from "@/app/components/molecules/money-summary";
import { OptionChips } from "@/app/components/molecules/option-chips";
import { Screen } from "@/app/components/molecules/screen";
import { Composer } from "@/app/components/organisms/composer";
import { TaskFormSheet } from "@/app/components/organisms/task-form-sheet";
import { TaskList } from "@/app/components/organisms/task-list";
import { MilestonesButton } from "./components/milestones-button";
import { FILTER_OPTIONS, useTasksPage } from "./use-tasks-page";

export function TasksPage() {
  const { state, view, controls, actions } = useTasksPage();

  return (
    <Screen>
      <Screen.Header title="Tarefas" subtitle="O dinheiro mora dentro de cada uma">
        <Screen.IconButton icon="plus" label="Nova tarefa" onPress={controls.openForm} />
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.status !== "ready" ? null : (
          <>
            <OptionChips
              options={FILTER_OPTIONS}
              value={state.filter}
              onChange={controls.showFilter}
            />
            <MoneySummary toPay={view.toPay} toReceive={view.toReceive} />
            <MilestonesButton detail={view.openMilestones} onPress={controls.openMilestones} />
            {/* Trocar de filtro faz a lista nova surgir, sem piscar. */}
            <Animated.View key={state.filter} entering={FadeIn.duration(180)} style={{ gap: 8 }}>
              {view.groups.length === 0 ? (
                <EmptyCard
                  title="Nada por aqui"
                  hint="Peça uma tarefa para a Yuna ou toque no +."
                />
              ) : null}
              {view.groups.map((group) => (
                <View key={group.key} className="gap-2">
                  <View className="mt-1 flex-row justify-between">
                    <Text variant="heading">{group.title}</Text>
                    <Text variant="muted">{group.count}</Text>
                  </View>
                  <TaskList rows={group.rows} />
                </View>
              ))}
            </Animated.View>
          </>
        )}
      </Screen.Body>
      <Composer
        placeholder="Peça uma tarefa…"
        value={view.request}
        onChange={controls.changeRequest}
        onSend={actions.ask}
      />
      {state.isFormOpen ? <TaskFormSheet onClose={controls.closeForm} /> : null}
    </Screen>
  );
}
