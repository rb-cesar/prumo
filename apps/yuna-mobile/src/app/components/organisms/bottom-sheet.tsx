import { KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/app/components/atoms/text";

type Props = { title: string; onClose: () => void; children: React.ReactNode };

/** A folha que sobe de baixo; o voltar do Android fecha. */
export function BottomSheet({ title, onClose, children }: Props) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-end bg-overlay">
        <Pressable accessibilityLabel="Fechar" className="flex-1" onPress={onClose} />
        <View className="max-h-[85%] rounded-t-[20px] border-t border-line bg-surface">
          <View className="mt-2.5 h-1 w-10 self-center rounded-full bg-line" />
          <ScrollView contentContainerClassName="gap-2.5 p-4" keyboardShouldPersistTaps="handled">
            <Text variant="heading" className="text-[18px]">
              {title}
            </Text>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
