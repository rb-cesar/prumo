/*
 * O botão e o gesto de voltar do Android. Sem isto, o Capacitor deixa o sistema fechar o app.
 */

import { App } from "@capacitor/app";

/** Chama `onBack` a cada voltar. Devolve como parar de ouvir. */
export function listenAndroidBack(onBack: () => void): () => void {
  const listener = App.addListener("backButton", onBack);
  return () => void listener.then((handle) => handle.remove());
}

/** Sai do app sem encerrá-lo, como o voltar do Android faz na tela inicial. */
export function leaveApp(): void {
  void App.minimizeApp();
}
