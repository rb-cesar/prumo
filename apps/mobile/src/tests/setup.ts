/* Preparação de todos os testes: ninguém chama a API de verdade nem mostra avisos do celular. */

import { afterEach, beforeEach, vi } from "vitest";
import { useAccessStore } from "@/stores/access.store";
import { initialChat, useChatStore } from "@/stores/chat.store";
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

/** A chave dos testes: quem testa a entrada no app a tira. */
const testAccessKey = "prumo_teste";

beforeEach(() => {
  vi.stubGlobal("fetch", fakeApi.fetch);
  fakeApi.reset();
  testNotifier.reset();
  localStorage.clear();
  useAccessStore.setState({ accessKey: testAccessKey, wasRejected: false });
  useChatStore.setState(initialChat());
});
/** Quem simula a data não precisa lembrar de desfazer. */
afterEach(() => {
  vi.useRealTimers();
});
