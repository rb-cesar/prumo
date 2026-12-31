import { useIsFocused } from "expo-router";
import type { Ref } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { Situation } from "yuna-character";
import { Yuna, type YunaHandle } from "yuna-character/native";
import { colors } from "@/app/styles/tokens";
import type { ChatMode } from "@/stores/chat-mode.store";

type Props = {
  mode: Exclude<ChatMode, "chat">;
  situation: Situation;
  ref: Ref<YunaHandle>;
};

/** Escurece a parte de baixo, para a conversa se ler por cima dela. */
function Scrim() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.35" stopColor={colors.bg} stopOpacity="0" />
          <Stop offset="0.57" stopColor={colors.bg} stopOpacity="0.92" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#scrim)" />
    </Svg>
  );
}

/**
 * O lugar dela na tela. Trocar entre `top` e `full` só muda o estilo: a página continua aberta, sem
 * carregar de novo.
 */
export function YunaStage({ mode, situation, ref }: Props) {
  const isFocused = useIsFocused();
  const isFull = mode === "full";

  return (
    <View className={isFull ? "absolute inset-0" : "flex-[42]"}>
      <Yuna ref={ref} crop={isFull ? "full" : "bust"} situation={situation} isPaused={!isFocused} />
      {isFull ? <Scrim /> : null}
    </View>
  );
}
