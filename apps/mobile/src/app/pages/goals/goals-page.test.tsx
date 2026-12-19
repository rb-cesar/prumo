import type { GoalResponse } from "@prumo/shared/schemas/goal.schema";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { dentist, trip } from "@/tests/goals";
import { renderWithQuery } from "@/tests/render-with-query";
import { GoalsPage } from "./goals-page";

afterEach(cleanup);

function renderPage(goals: GoalResponse[] = []) {
  fakeApi.hasGoals(goals);
  renderWithQuery(<GoalsPage />);
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("GoalsPage", () => {
  it("sem metas, mostra o aviso de lista vazia", async () => {
    renderPage();

    expect(await screen.findByText("Nenhuma meta aqui")).not.toBeNull();
  });

  it("sem internet, deixa tentar de novo", async () => {
    fakeApi.goOffline();
    renderPage([dentist]);
    await screen.findByText("Não foi possível carregar as metas");

    fakeApi.goOffline(false);
    press("Tentar de novo");

    expect(await screen.findByText("Dentista")).not.toBeNull();
  });

  it("cada aba mostra as metas daquele prazo", async () => {
    renderPage([dentist, trip]);
    await screen.findByText("Dentista");
    expect(screen.getByText("R$ 187 por semana")).not.toBeNull();
    expect(screen.queryByText("Viagem de julho")).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Longo prazo" }));

    expect(screen.getByText("R$ 1.800,00 de R$ 5.000,00")).not.toBeNull();
    expect(screen.queryByText("Dentista")).toBeNull();
  });

  it("cria uma meta pela folha Nova meta, e ela aparece na lista", async () => {
    fakeApi.answer("POST /goals", 201);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Nova meta/ }));
    const sheet = await screen.findByRole("dialog", { name: "Nova meta" });
    const fill = (label: string, value: string) =>
      fireEvent.change(within(sheet).getByLabelText(label), { target: { value } });

    fill("Nome da meta", "Notebook");
    fill("Quanto quero juntar", "4.000,00");
    fill("Prazo", "2026-12-30");
    fakeApi.hasGoals([{ ...dentist, title: "Notebook" }]);
    fireEvent.click(within(sheet).getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Notebook")).not.toBeNull();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("registra um aporte pelo atalho e mostra o novo guardado", async () => {
    const contribute = `POST /goals/${dentist.id}/contributions`;
    fakeApi.answer(contribute, 201);
    renderPage([dentist]);
    fireEvent.click(await screen.findByRole("button", { name: /Dentista/ }));

    press("+ R$ 100");
    fakeApi.hasGoals([{ ...dentist, savedInCents: 10000, ratio: 0.125 }]);
    press("Guardar");

    expect(await screen.findByText("R$ 100,00 de R$ 800,00")).not.toBeNull();
    expect(screen.getByText("13%")).not.toBeNull();
    expect(fakeApi.requestsTo(contribute)).toMatchObject([{ body: { amountInCents: 10000 } }]);
  });

  it("tocar duas vezes em Guardar faz um aporte só", async () => {
    const contribute = `POST /goals/${dentist.id}/contributions`;
    fakeApi.answer(contribute, 201);
    renderPage([dentist]);
    fireEvent.click(await screen.findByRole("button", { name: /Dentista/ }));

    press("+ R$ 100");
    press("Guardar");
    press("Guardar");

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Guardar" }).hasAttribute("disabled")).toBe(false),
    );
    expect(fakeApi.requestsTo(contribute)).toHaveLength(1);
  });

  it("marca como concluída a meta que chegou ao alvo", async () => {
    renderPage([{ ...dentist, savedInCents: 80000, ratio: 1, isCompleted: true, pace: null }]);

    expect(await screen.findByText("Concluída")).not.toBeNull();
    expect(screen.queryByText("Ritmo necessário")).toBeNull();
  });

  it("exclui a meta em dois passos", async () => {
    const remove = `DELETE /goals/${dentist.id}`;
    fakeApi.answer(remove, 204);
    renderPage([dentist]);
    fireEvent.click(await screen.findByRole("button", { name: /Dentista/ }));

    press("Excluir meta");
    expect(fakeApi.requestsTo(remove)).toEqual([]);
    fakeApi.hasGoals([]);
    press("Confirmar exclusão");

    await waitFor(() => expect(screen.queryByText("Dentista")).toBeNull());
    expect(fakeApi.requestsTo(remove)).toHaveLength(1);
  });
});
