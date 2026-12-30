import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";

export function ChatBubble({ mine, text }: { mine: boolean; text: string }) {
  return (
    <View
      className={`max-w-[85%] rounded-[18px] px-3.5 py-2 ${mine ? "self-end bg-accent-soft" : "self-start border border-line bg-surface"}`}
    >
      <Text>{text}</Text>
    </View>
  );
}
