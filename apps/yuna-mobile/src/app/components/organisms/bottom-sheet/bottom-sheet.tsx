import { Modal, Pressable, ScrollView, View } from "react-native";
import { GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated from "react-native-reanimated";
import { Text } from "@/app/components/atoms/text";
import { colors } from "@/app/styles/tokens";
import { useSheetDrag } from "./use-sheet-drag";

type Props = { title: string; onClose: () => void; children: React.ReactNode };

/**
 * A folha que sobe de baixo. Puxada pela ponta, abre em tela inteira ou desce e fecha; o toque fora e o
 * voltar do Android também fecham.
 */
export function BottomSheet({ title, onClose, children }: Props) {
  const sheet = useSheetDrag(onClose);

  return (
    <Modal transparent animationType="fade" onRequestClose={sheet.close}>
      {/* A janela do Modal é outra: os gestos precisam de uma raiz aqui dentro. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior="padding"
          style={{ flex: 1, backgroundColor: colors.overlay }}
        >
          <View
            className="flex-1"
            style={{ marginTop: sheet.top }}
            onLayout={(event) => sheet.measure.full(event.nativeEvent.layout.height)}
          >
            <Pressable accessibilityLabel="Fechar" className="flex-1" onPress={sheet.close} />
            <Animated.View
              style={[
                { position: "absolute", left: 0, right: 0, bottom: 0, height: sheet.height },
                sheet.style,
              ]}
            >
              <View className="flex-1 rounded-t-[20px] border-t border-line bg-surface">
                <GestureDetector gesture={sheet.gesture}>
                  <View
                    className="px-4 pb-1 pt-2.5"
                    onLayout={(event) => sheet.measure.header(event.nativeEvent.layout.height)}
                  >
                    <View className="h-1 w-10 self-center rounded-full bg-line" />
                    <Text variant="heading" className="pt-4 text-[18px]">
                      {title}
                    </Text>
                  </View>
                </GestureDetector>
                <ScrollView
                  style={{ height: sheet.scrollHeight, flexGrow: 0 }}
                  keyboardShouldPersistTaps="handled"
                >
                  <View
                    className="gap-2.5 px-4 pb-4 pt-1.5"
                    onLayout={(event) => sheet.measure.content(event.nativeEvent.layout.height)}
                  >
                    {children}
                  </View>
                </ScrollView>
              </View>
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
