import { useMemo, useRef } from "react";
import { useWindowDimensions } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import type { YunaHandle } from "yuna-character/native";

/** A cada quanto o olhar é mandado para a página: mais que isso não se nota. */
const EVERY_MS = 50;
/** Onde fica o rosto dela, em fração da altura da tela. */
const FACE_AT = 0.25;

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

/**
 * O olhar dela segue o dedo que desliza na conversa. Toque parado não conta, e a rolagem continua
 * junto: por isso os dois gestos, o da tela e o da lista.
 */
export function useFingerGaze() {
  const yuna = useRef<YunaHandle>(null);
  const sentAt = useRef(0);
  const { width, height } = useWindowDimensions();

  const gestures = useMemo(() => {
    const scroll = Gesture.Native();
    const slide = Gesture.Pan()
      .runOnJS(true)
      .simultaneousWithExternalGesture(scroll)
      .onUpdate(({ absoluteX, absoluteY }) => {
        if (Date.now() - sentAt.current < EVERY_MS) return;
        sentAt.current = Date.now();
        yuna.current?.look([
          clamp((absoluteX / width) * 2 - 1),
          clamp((height * FACE_AT - absoluteY) / (height / 2)),
        ]);
      })
      .onFinalize(() => yuna.current?.look(null));
    return { slide, scroll };
  }, [width, height]);

  return { yuna, gestures };
}
