import { type ComponentRef, useRef, useState } from "react";
import { View } from "react-native";
import { KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaFrame } from "react-native-safe-area-context";

/**
 * O que acompanha o teclado: sobe e desce com ele, no mesmo ritmo, sem que o resto da tela mexa ou
 * mude de tamanho.
 */
export function KeyboardFollower({ children }: { children: React.ReactNode }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const frame = useSafeAreaFrame();
  const [below, setBelow] = useState(0);

  // O que já há embaixo dele, como o menu, o teclado cobre antes de precisar empurrar.
  const measure = () =>
    box.current?.measure((_x, _y, _width, height, _pageX, pageY) =>
      setBelow(Math.max(0, frame.height - pageY - height)),
    );

  return (
    <View ref={box} onLayout={measure}>
      <KeyboardStickyView offset={{ closed: 0, opened: below }}>{children}</KeyboardStickyView>
    </View>
  );
}
