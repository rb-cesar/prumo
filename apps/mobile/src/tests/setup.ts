/* Preparação de todos os testes: ninguém chama a API de verdade nem mostra avisos do celular. */

import { afterEach, beforeEach, vi } from "vitest";
import { useAccessStore } from "@/stores/access.store";
import { useAppearanceStore } from "@/stores/appearance.store";
import { initialChat, useChatStore } from "@/stores/chat.store";
import { testAndroidBack } from "./android-back";
import { fakeApi } from "./fake-api";
import { testNotifier } from "./notifier";

vi.mock("@/infra/notifier/local-notifier", async () => {
  const { testNotifier } = await import("./notifier");
  return {
    LocalNotifier: class {
      askPermission = testNotifier.askPermission;
      isAllowed = testNotifier.isAllowed;
      send = testNotifier.send;
    },
  };
});

vi.mock("@/infra/android-back", async () => {
  const { testAndroidBack } = await import("./android-back");
  return { listenAndroidBack: testAndroidBack.listen, leaveApp: testAndroidBack.leave };
});

vi.mock("@/infra/system-bars", () => ({ paintSystemBars: vi.fn() }));

/** A chave dos testes: quem testa a entrada no app a tira. */
const testAccessKey = "prumo_teste";

beforeEach(() => {
  vi.stubGlobal("fetch", fakeApi.fetch);
  fakeApi.reset();
  testNotifier.reset();
  testAndroidBack.reset();
  localStorage.clear();
  useAppearanceStore.setState({ theme: "system", darkPalette: "carvao" });
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.darkPalette;
  useAccessStore.setState({ accessKey: testAccessKey, wasRejected: false });
  useChatStore.setState(initialChat());
});
/** Quem simula a data não precisa lembrar de desfazer. */
afterEach(() => {
  vi.useRealTimers();
});
