import { Text as NativeText, StyleSheet, View } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { colors } from "@/app/styles/tokens";
import { parseMarkdown, plainOf, type Span, shownOf } from "./markdown";
import { useTypedText } from "./use-typed-text";

/* A fonte do artefato em cada estilo: pedir o peso ao Android trocaria pela fonte do sistema. */
const FONTS = StyleSheet.create({
  bold: { fontFamily: "Manrope_700Bold" },
  italic: { fontFamily: "Manrope_600SemiBold" },
  code: { color: colors.accent },
});

/** A cor do texto com a transparência: dentro de um texto, só a cor muda por letra. */
function withOpacity(color: string, opacity: number): string {
  if (opacity >= 1) return color;
  const alpha = Math.round(opacity * 255)
    .toString(16)
    .padStart(2, "0");
  return `${color}${alpha}`;
}

function spanOf({ key, text, styles, opacity }: Span) {
  const color = styles.includes("code") ? colors.accent : colors.ink;
  return (
    <NativeText
      key={key}
      style={[...styles.map((style) => FONTS[style]), { color: withOpacity(color, opacity) }]}
    >
      {text}
    </NativeText>
  );
}

/** A resposta dela, em Markdown, surgindo aos poucos quando é nova. */
export function ReplyText({ text, isNew }: { text: string; isNew: boolean }) {
  const blocks = parseMarkdown(text);
  const plain = plainOf(blocks);
  const { solid, fading } = useTypedText(plain, isNew);

  return (
    <View className="gap-1">
      {shownOf(blocks, solid.length, fading).map((block) => {
        const content = (
          <Text variant={block.kind === "heading" ? "strong" : "body"}>
            {block.spans.map(spanOf)}
          </Text>
        );
        if (block.kind !== "item") return <View key={block.key}>{content}</View>;
        return (
          <View key={block.key} className="flex-row gap-2">
            <Text>{block.marker}</Text>
            <View className="shrink">{content}</View>
          </View>
        );
      })}
    </View>
  );
}
