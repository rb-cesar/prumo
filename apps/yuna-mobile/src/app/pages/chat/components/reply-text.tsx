import { Text as NativeText } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { colors } from "@/app/styles/tokens";
import { useTypedText } from "./use-typed-text";

/** A cor do texto com a transparência: dentro de um texto, só a cor muda por letra. */
function inkAt(opacity: number): string {
  const alpha = Math.round(opacity * 255)
    .toString(16)
    .padStart(2, "0");
  return `${colors.ink}${alpha}`;
}

export function ReplyText({ text, isNew }: { text: string; isNew: boolean }) {
  const { solid, fading } = useTypedText(text, isNew);

  return (
    <Text>
      {solid}
      {fading.map((part) => (
        <NativeText key={part.key} style={{ color: inkAt(part.opacity) }}>
          {part.text}
        </NativeText>
      ))}
    </Text>
  );
}
