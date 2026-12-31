import { Image, View } from "react-native";
import { useChatModeStore } from "@/stores/chat-mode.store";
import { Text } from "./text";

const FACE = require("yuna-character/face.png");

/** A marca dela, ao lado do que ela diz; `isLarge` é o da primeira tela. */
export function Avatar({ isLarge }: { isLarge?: boolean }) {
  // Temporário: no tamanho só o avatar vai a letra. Para o rosto voltar, é tirar este desvio.
  const isLetter = useChatModeStore((state) => state.mode === "chat");
  const size = isLarge ? 96 : 32;
  const style = { width: size, height: size };

  if (isLetter) {
    return (
      <View
        style={style}
        className="items-center justify-center rounded-full border border-line bg-surface"
      >
        <Text variant={isLarge ? "title" : "heading"} className="text-accent">
          Y
        </Text>
      </View>
    );
  }
  return (
    <Image
      source={FACE}
      // Pelo `style`: a imagem traz o próprio tamanho, que passaria por cima das classes.
      style={style}
      className="rounded-full border border-line bg-surface"
    />
  );
}
