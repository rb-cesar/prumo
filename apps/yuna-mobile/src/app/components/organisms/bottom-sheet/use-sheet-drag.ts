import { useEffect, useState } from "react";
import { Gesture } from "react-native-gesture-handler";
import {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { SHEET_IN_MS, TRANSITION_CURVE } from "@/app/styles/motion";
import { positionAfterDrag } from "./sheet-position";

/** Em repouso a folha não passa desta parte da tela. */
const MOST_AT_REST = 0.85;
/** O dedo anda um pouco antes de a folha sair do lugar, para um toque não a mexer. */
const DRAG_AFTER = 6;
const TIMING = { duration: SHEET_IN_MS, easing: Easing.bezier(...TRANSITION_CURVE) };

/**
 * A altura da folha e o dedo nela. Em repouso ela tem o tamanho do que mostra; puxada para cima, ocupa a
 * tela. O que se anima é só o deslocamento de uma folha do tamanho da tela, que o celular move sem
 * refazer o desenho; a área que rola muda de altura uma vez, ao começar e ao terminar.
 */
export function useSheetDrag(onClose: () => void) {
  const { top } = useSafeAreaInsets();
  const [full, setFull] = useState(0);
  const [header, setHeader] = useState(0);
  const [content, setContent] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const isMeasured = full > 0 && header > 0 && content > 0;
  const rest = isMeasured ? Math.min(header + content, full * MOST_AT_REST) : 0;
  const target = isExpanded ? full : rest;
  const shown = useSharedValue(0);
  const start = useSharedValue(0);

  useEffect(() => {
    if (isMeasured) shown.value = withTiming(target, TIMING);
  }, [isMeasured, target, shown]);

  const slideOut = () => {
    "worklet";
    shown.value = withTiming(0, TIMING, (finished) => {
      if (finished) scheduleOnRN(onClose);
    });
  };

  const gesture = Gesture.Pan()
    .activeOffsetY([-DRAG_AFTER, DRAG_AFTER])
    .onStart(() => {
      cancelAnimation(shown);
      start.value = shown.value;
      scheduleOnRN(setIsDragging, true);
    })
    .onUpdate((event) => {
      shown.value = Math.min(full, Math.max(0, start.value - event.translationY));
    })
    .onEnd((event) => {
      const position = positionAfterDrag({
        from: isExpanded ? "full" : "rest",
        moved: event.translationY,
        velocity: event.velocityY,
        rest,
        full,
      });
      if (position === "closed") return slideOut();
      const expands = position === "full";
      // Mudando de tamanho, quem anima é o efeito acima; senão, a folha volta daqui.
      if (expands === isExpanded) shown.value = withTiming(expands ? full : rest, TIMING);
      else scheduleOnRN(setIsExpanded, expands);
    })
    .onFinalize(() => {
      scheduleOnRN(setIsDragging, false);
    });

  const style = useAnimatedStyle(
    () => ({ transform: [{ translateY: full - shown.value }] }),
    [full],
  );

  return {
    gesture,
    style,
    /** O espaço da barra do alto, que a folha nunca cobre. */
    top,
    height: full,
    /** `undefined` até medir: o conteúdo se acomoda sozinho. */
    scrollHeight: isMeasured ? (isDragging ? full : target) - header : undefined,
    measure: { full: setFull, header: setHeader, content: setContent },
    close: slideOut,
  };
}
