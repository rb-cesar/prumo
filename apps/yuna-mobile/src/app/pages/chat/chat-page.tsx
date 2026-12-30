import { type ComponentRef, Suspense, useRef } from "react";
import { ActivityIndicator, KeyboardAvoidingView, ScrollView } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Text } from "@/app/components/atoms/text";
import { Screen } from "@/app/components/molecules/screen";
import { Composer } from "@/app/components/organisms/composer";
import { colors } from "@/app/styles/tokens";
import { ChatEntryView } from "./components/chat-entry";
import { Opening } from "./components/opening";
import { useChatPage } from "./use-chat-page";

function Conversation() {
  const { state, view, controls, actions } = useChatPage();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1">
      <ScrollView
        ref={list}
        className="flex-1"
        contentContainerClassName="gap-2 px-3.5 py-3"
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd()}
      >
        {view.entries.length === 0 ? <Opening onPick={controls.change} /> : null}
        {view.entries.map((entry) => (
          <Animated.View key={entry.key} entering={FadeIn.duration(200)}>
            <ChatEntryView
              entry={entry}
              isNew={view.isNew(entry)}
              taskRow={view.taskRow}
              milestoneCard={view.milestoneCard}
              titleOf={view.titleOf}
              onApproval={actions.answerApproval}
            />
          </Animated.View>
        ))}
        {state.hasFailed ? (
          <Text variant="danger">Não consegui responder. Confira a internet e peça de novo.</Text>
        ) : null}
      </ScrollView>
      <Composer
        placeholder="Peça para a Yuna…"
        value={view.text}
        onChange={controls.change}
        onSend={actions.send}
      />
    </KeyboardAvoidingView>
  );
}

export function ChatPage() {
  return (
    <Screen>
      <Screen.Header title="Yuna" />
      {/* A conversa guardada chega antes de a tela aparecer. */}
      <Suspense fallback={<ActivityIndicator color={colors.accent} />}>
        <Conversation />
      </Suspense>
    </Screen>
  );
}
