import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/app/components/atoms/button";
import { Screen } from "@/app/components/molecules/screen";
import { ChatEntries } from "@/app/pages/chat/components/chat-entries";
import { useDayPage } from "./use-day-page";

/** A conversa de um dia que já passou, só para ler. */
export function DayPage() {
  const { state, view, actions } = useDayPage();

  return (
    <Screen>
      <Screen.Header title={view.title} subtitle="Só para ler" onBack={actions.goBack} />
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={actions.reload} />
        <ChatEntries entries={view.entries} />
      </Screen.Body>
      {/* No lugar da caixa de texto. */}
      <SafeAreaView edges={["bottom"]} className="px-4 py-2">
        <Button label="Voltar para hoje" onPress={actions.goBack} />
      </SafeAreaView>
    </Screen>
  );
}
