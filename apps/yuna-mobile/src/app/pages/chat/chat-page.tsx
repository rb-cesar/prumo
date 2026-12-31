import { type ComponentRef, Suspense, useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Screen } from "@/app/components/molecules/screen";
import { Composer } from "@/app/components/organisms/composer";
import { colors } from "@/app/styles/tokens";
import { type ChatMode, useChatModeStore } from "@/stores/chat-mode.store";
import { ChatEntries } from "./components/chat-entries";
import { DaysSheet } from "./components/days-sheet";
import { Opening } from "./components/opening";
import { YunaStage } from "./components/yuna-stage";
import { useChatPage } from "./use-chat-page";
import { useFingerGaze } from "./use-finger-gaze";

/** Quanto da tela a conversa ocupa, conforme o tamanho dela. */
const CONVERSATION: Record<ChatMode, string> = {
  chat: "flex-1",
  top: "flex-[58]",
  full: "flex-[54]",
};

function Conversation({ mode }: { mode: ChatMode }) {
  const { state, view, controls, actions } = useChatPage();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const gaze = useFingerGaze();

  return (
    // Nada aqui se ajusta ao teclado: ele cobre o que estiver embaixo, e só a caixa de texto sobe.
    <View className="flex-1">
      <GestureDetector gesture={gaze.gestures.slide}>
        <View className="flex-1" collapsable={false}>
          {mode === "chat" ? null : (
            <YunaStage ref={gaze.yuna} mode={mode} situation={view.situation} />
          )}
          {/* Deixa o toque passar para ela, que está atrás. */}
          {mode === "full" ? <View className="flex-[46]" pointerEvents="none" /> : null}
          <GestureDetector gesture={gaze.gestures.scroll}>
            <ScrollView
              ref={list}
              className={CONVERSATION[mode]}
              fadingEdgeLength={mode === "full" ? 60 : 0}
              contentContainerClassName="gap-2 px-3.5 py-3"
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() => list.current?.scrollToEnd()}
            >
              {view.entries.length === 0 ? <Opening onPick={controls.change} /> : null}
              <ChatEntries
                entries={view.entries}
                isNew={view.isNew}
                onApproval={actions.answerApproval}
              />
              {state.hasFailed ? (
                <View className="gap-2">
                  <Text variant="danger">Não consegui responder. Confira a internet.</Text>
                  {state.canRetry ? (
                    <Button variant="secondary" label="Tentar de novo" onPress={actions.retry} />
                  ) : null}
                </View>
              ) : null}
            </ScrollView>
          </GestureDetector>
          <Composer
            placeholder="Peça para a Yuna…"
            value={view.text}
            onChange={controls.change}
            onSend={actions.send}
            onRecording={controls.setRecording}
          />
        </View>
      </GestureDetector>
    </View>
  );
}

export function ChatPage() {
  const [isShowingDays, setIsShowingDays] = useState(false);
  const { mode, load, cycle } = useChatModeStore();
  useEffect(() => void load(), [load]);

  return (
    <Screen>
      <Screen.Header title="Yuna">
        <Screen.IconButton
          icon="maximize-2"
          color="muted"
          label="Tamanho da Yuna"
          onPress={cycle}
        />
        <Screen.IconButton
          icon="clock"
          color="muted"
          label="Dias anteriores"
          onPress={() => setIsShowingDays(true)}
        />
      </Screen.Header>
      {/* A conversa guardada chega antes de a tela aparecer. */}
      <Suspense fallback={<ActivityIndicator color={colors.accent} />}>
        <Conversation mode={mode} />
      </Suspense>
      {isShowingDays ? <DaysSheet onClose={() => setIsShowingDays(false)} /> : null}
    </Screen>
  );
}
