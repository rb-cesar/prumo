import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testAndroidBack } from "@/tests/android-back";
import { keepFlows, makeFlow } from "@/tests/flows";
import { openAppAt } from "@/tests/open-app";

/** O jsdom não mede nada: o React Flow só precisa que o observador exista. */
class SilentObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const back = () => act(async () => testAndroidBack.press());
const tap = async (role: "button" | "link", name: string) =>
  fireEvent.click(await screen.findByRole(role, { name }));
const dialog = (name: string) => screen.queryByRole("dialog", { name });

describe("voltar do Android", () => {
  afterEach(cleanup);

  it("volta uma tela por vez e só sai do app em Hoje", async () => {
    openAppAt("/");
    await tap("link", "Tarefas");
    await tap("link", "Finanças");

    await back();
    expect(screen.getByRole("link", { name: "Tarefas" })).toHaveProperty("ariaCurrent", "page");
    await back();
    expect(screen.getByRole("link", { name: "Hoje" })).toHaveProperty("ariaCurrent", "page");
    expect(testAndroidBack.timesLeft).toBe(0);

    await back();
    expect(testAndroidBack.timesLeft).toBe(1);
  });

  it("fecha primeiro o que está por cima, sem mudar de tela", async () => {
    openAppAt("/");
    await tap("link", "Escrever para o Prumo");
    await tap("button", "Conversas");
    expect(dialog("Conversas")).not.toBeNull();

    await back();
    expect(dialog("Conversas")).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Mensagem" })).not.toBeNull();

    await back();
    expect(screen.queryByRole("textbox", { name: "Mensagem" })).toBeNull();
    expect(testAndroidBack.timesLeft).toBe(0);
  });

  it("no editor, fecha a folha e depois volta para os fluxos", async () => {
    vi.stubGlobal("ResizeObserver", SilentObserver);
    keepFlows(makeFlow([], []));
    openAppAt("/flows");
    await tap("link", "Hoje");
    await tap("link", "Flow");
    fireEvent.click((await screen.findByText("Fluxo de teste")).closest("a") as HTMLElement);
    await tap("button", "Node");
    expect(screen.queryByRole("dialog")).not.toBeNull();

    await back();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Testar" })).not.toBeNull();

    await back();
    expect(screen.queryByRole("button", { name: "Testar" })).toBeNull();
    expect(testAndroidBack.timesLeft).toBe(0);
  });
});
