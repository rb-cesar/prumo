/*
 * O voltar do Android, para as telas: quem fala com o celular é a infra.
 */

import { useEffect, useRef } from "react";
import { listenAndroidBack } from "../infra/android-back";

export { leaveApp } from "../infra/android-back";

/** Chama `onBack` a cada voltar, enquanto a tela estiver montada. */
export function useAndroidBackListener(onBack: () => void): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  useEffect(() => listenAndroidBack(() => onBackRef.current()), []);
}
