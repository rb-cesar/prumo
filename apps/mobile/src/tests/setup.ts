/* Preparação de todos os testes: ninguém chama a API de verdade. */

import { afterEach, beforeEach, vi } from "vitest";
import { useAccessStore } from "@/stores/access.store";
import { initialChat, useChatStore } from "@/stores/chat.store";
import { fakeApi } from "./fake-api";

/** A chave dos testes: quem testa a entrada no app a tira. */
const testAccessKey = "prumo_teste";

beforeEach(() => {
  vi.stubGlobal("fetch", fakeApi.fetch);
  fakeApi.reset();
  localStorage.clear();
  useAccessStore.setState({ accessKey: testAccessKey, wasRejected: false });
  useChatStore.setState(initialChat());
});
/** Quem simula a data não precisa lembrar de desfazer. */
afterEach(() => {
  vi.useRealTimers();
});
