import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { today } from "@/tests/freeze-day";
import { renderWithQuery } from "@/tests/render-with-query";
import { backlogTask, listedTask } from "@/tests/tasks";
import { TodayPage } from "./today-page";

afterEach(cleanup);

const dueToday = listedTask({ dueDate: today });
const agenda = { focusTaskIds: ["task-1"], upcomingTaskIds: [], amountDueSoonInCents: 0 };

describe("TodayPage", () => {
  it("mostra o pode gastar hoje, o ciclo e os avisos de dia vazio", async () => {
    renderWithQuery(<TodayPage />);

    expect(await screen.findByText("Pode gastar hoje")).not.toBeNull();
    expect(screen.getByText("R$ 158,33")).not.toBeNull();
    expect(screen.getByText("Nada pendente para hoje")).not.toBeNull();
    expect(screen.getByText("Nenhum vencimento nos próximos 7 dias")).not.toBeNull();
    expect(screen.getByText("Nenhuma meta ainda")).not.toBeNull();
    expect(screen.getByText("Ciclo 8 a 14 nov")).not.toBeNull();
  });

  it("lista o que vence hoje e conclui ao tocar no círculo", async () => {
    fakeApi.hasTasks([dueToday], { agenda });
    fakeApi.answer("PUT /tasks/task-1/stage", 204);
    renderWithQuery(<TodayPage />);
    const check = await screen.findByRole("button", { name: "Concluir: Pagar conta de luz" });
    fakeApi.hasTasks([]);

    fireEvent.click(check);

    expect(await screen.findByText("Nada pendente para hoje")).not.toBeNull();
  });

  it("mostra o que vence nos próximos dias, com o valor", async () => {
    const freelance = backlogTask({
      title: "Receber o freela",
      dueDate: "2026-11-15",
      money: { amountInCents: 80000, direction: "income", envelopeId: null },
    });
    fakeApi.hasTasks([freelance], {
      agenda: { ...agenda, focusTaskIds: [], upcomingTaskIds: ["task-1"] },
    });
    renderWithQuery(<TodayPage />);

    expect(await screen.findByText("Receber o freela")).not.toBeNull();
    expect(screen.getByText("+R$ 800,00")).not.toBeNull();
  });

  it("revisa o ciclo: pede pelo menos uma resposta, salva e troca o botão pelo aviso", async () => {
    fakeApi.refuse("PUT /cycles/current/review", 422, "review-needs-an-answer");
    renderWithQuery(<TodayPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Fazer a revisão do ciclo" }));
    const sheet = within(screen.getByRole("dialog", { name: "Revisão do ciclo 8 a 14 nov" }));
    const save = () => fireEvent.click(sheet.getByRole("button", { name: "Salvar revisão" }));

    save();
    expect((await sheet.findByRole("alert")).textContent).toBe(
      "Responda pelo menos uma pergunta para salvar a revisão.",
    );

    fakeApi.answer("PUT /cycles/current/review", 204);
    fakeApi.answer("GET /cycles/current/review", 200, {
      review: {
        cycleStart: "2026-11-08",
        worked: "Planejei na segunda",
        hindered: "—",
        changeNext: "—",
        savedOn: today,
      },
    });
    fireEvent.change(sheet.getByLabelText("O que funcionou?"), {
      target: { value: "Planejei na segunda" },
    });
    save();

    expect(await screen.findByText("Revisão do ciclo salva.")).not.toBeNull();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fakeApi.requestsTo("PUT /cycles/current/review").at(-1)?.body).toMatchObject({
      worked: "Planejei na segunda",
    });
  });
});
