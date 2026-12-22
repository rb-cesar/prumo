import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { keepFlows, makeEdge, makeFlow, makeNode } from "@/tests/flows";
import { freezeDay } from "@/tests/freeze-day";
import { openAppAt } from "@/tests/open-app";

/** O jsdom não mede nada: o React Flow só precisa que o observador exista. */
class SilentObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  freezeDay("2026-12-22");
  vi.stubGlobal("ResizeObserver", SilentObserver);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = (name: string | RegExp) => screen.findByRole("button", { name });
const click = async (name: string | RegExp) => fireEvent.click(await button(name));

describe("FlowEditorPage", () => {
  it("monta um fluxo pelo toque e guarda sozinho", async () => {
    const savedFlows = keepFlows();
    openAppAt("/flows");
    await click("Montar um fluxo");
    expect(await screen.findByText("De onde vem a entrada?")).not.toBeNull();

    await click("Bloco");
    await click(/Tarefa fechada/);
    await click("Adicionar depois");
    await click(/Avisar/);

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes.map((node) => node.type)).toEqual([
        "task-closed",
        "notify",
      ]),
    );
    expect(savedFlows()[0]).toMatchObject({ name: "Fluxo 1", activeSince: null });
    expect(savedFlows()[0]?.diagram.edges).toHaveLength(1);
  });

  it("muda o bloco pela palavra da frase, e Desfazer volta", async () => {
    const savedFlows = keepFlows(
      makeFlow([makeNode("in", "daily")], [], { id: "f", activeSince: null }),
    );
    openAppAt("/flows/f");
    fireEvent.click(await screen.findByLabelText("Todo dia, entrada"));

    const sheet = await screen.findByRole("dialog", { name: "Todo dia" });
    fireEvent.click(within(sheet).getByRole("button", { name: "8:00" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "18:00" }));
    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[0]?.settings).toEqual({ time: "18:00" }),
    );

    await click("Desfazer");
    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[0]?.settings).toEqual({ time: "08:00" }),
    );
  });

  it("completa o retorno do script com o que o próximo bloco espera", async () => {
    const savedFlows = keepFlows(
      makeFlow(
        [
          makeNode("in", "task-closed"),
          makeNode("js", "script", { body: "  return {};", sampleOutput: {} }),
          makeNode("out", "notify"),
        ],
        [makeEdge("in", "js"), makeEdge("js", "out")],
        { id: "f", activeSince: null },
      ),
    );
    openAppAt("/flows/f");
    fireEvent.click(await screen.findByLabelText("Tratar dados, tratamento"));

    await click("Colocar o que falta no retorno");

    const code = await screen.findByLabelText<HTMLTextAreaElement>("Código do tratamento");
    expect(code.value).toContain("titulo");
    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[1]?.settings).toMatchObject({
        body: expect.stringContaining("titulo"),
      }),
    );
  });

  it("não liga um fluxo sem saída, e diz o que falta", async () => {
    const savedFlows = keepFlows(
      makeFlow([makeNode("in", "daily")], [], { id: "f", activeSince: null }),
    );
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByRole("switch", { name: "Ligar fluxo" }));

    expect(await screen.findByText("Falta uma saída: para onde vai o resultado?")).not.toBeNull();
    expect(savedFlows()[0]?.activeSince).toBeNull();
  });

  it("muda o nome e apaga o fluxo", async () => {
    const savedFlows = keepFlows(makeFlow([], [], { id: "f", name: "Antigo", activeSince: null }));
    openAppAt("/flows/f");
    await click(/Antigo/);
    fireEvent.change(await screen.findByLabelText("Nome"), { target: { value: "Novo" } });
    await click("Salvar");

    await click(/Novo/);
    await click("Apagar fluxo");
    await click("Toque de novo para apagar");

    expect(await screen.findByText("Nenhum fluxo ainda")).not.toBeNull();
    expect(savedFlows()).toEqual([]);
  });

  it("sem internet, avisa, e guarda quando ela volta", async () => {
    const savedFlows = keepFlows(makeFlow([], [], { id: "f", activeSince: null }));
    openAppAt("/flows/f");
    await click("Bloco");
    fakeApi.goOffline();
    await click(/Todo dia/);
    expect(await screen.findByText(/Não foi possível falar com o servidor/)).not.toBeNull();
    expect(savedFlows()[0]?.diagram.nodes).toEqual([]);

    fakeApi.goOffline(false);
    await waitFor(() => expect(savedFlows()[0]?.diagram.nodes).toHaveLength(1), { timeout: 6000 });
  }, 10_000);

  it("avisa quando o fluxo não existe mais", async () => {
    openAppAt("/flows/nada");

    expect(await screen.findByText("Este fluxo não existe mais")).not.toBeNull();
  });
});
