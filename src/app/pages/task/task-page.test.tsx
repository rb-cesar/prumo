import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { freezeDay, today } from "@/tests/freeze-day";
import { openAppAt } from "@/tests/open-app";
import {
  expenseOf,
  makeMilestone,
  makeTask,
  savedTasks,
  seedMilestones,
  seedTasks,
} from "@/tests/records";

beforeEach(async () => {
  freezeDay();
  await seedMilestones([makeMilestone()]);
  await seedTasks([
    makeTask({
      id: "tomadas",
      title: "Trocar as tomadas",
      milestoneId: "room",
      dueDate: "2026-11-14",
      money: expenseOf(35000, "housing"),
    }),
  ]);
});
afterEach(cleanup);

describe("TaskPage", () => {
  it("mostra a tarefa como uma issue: situação, prazo, valor e o que aconteceu", async () => {
    openAppAt("/tasks/tomadas");

    expect(await screen.findByRole("heading", { name: "Trocar as tomadas" })).not.toBeNull();
    for (const text of ["Reforma do quarto", "Aberta", "Amanhã", "R$ 350,00", "Moradia"]) {
      expect(screen.getByText(text)).not.toBeNull();
    }
    expect(await screen.findByText("Criada por você")).not.toBeNull();
  });

  it("fechar conta o valor como pago hoje e entra no que aconteceu", async () => {
    openAppAt("/tasks/tomadas");

    fireEvent.click(await screen.findByRole("button", { name: "Fechar tarefa" }));

    expect(await screen.findByText("Pago em 13 nov")).not.toBeNull();
    expect(await screen.findByText("Fechada por você")).not.toBeNull();
    expect(await savedTasks()).toMatchObject([{ status: "closed", closedDate: today }]);
  });

  it("editar traz os campos preenchidos, e tirar o valor deixa a tarefa sem dinheiro", async () => {
    openAppAt("/tasks/tomadas");
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));

    expect((screen.getByLabelText("Valor") as HTMLInputElement).value).toBe("350,00");
    fireEvent.click(screen.getByRole("button", { name: "Sem valor" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Editada por você")).not.toBeNull();
    expect(screen.queryByText("R$ 350,00")).toBeNull();
    expect(await savedTasks()).toMatchObject([{ money: null, milestoneId: "room" }]);
  });

  it("excluir volta para as tarefas", async () => {
    openAppAt("/tasks/tomadas");
    fireEvent.click(await screen.findByRole("button", { name: "Editar" }));

    fireEvent.click(screen.getByRole("button", { name: "Excluir tarefa" }));
    fireEvent.click(screen.getByRole("button", { name: "Toque de novo para excluir" }));

    expect(await screen.findByRole("heading", { name: "Tarefas" })).not.toBeNull();
    expect(await savedTasks()).toEqual([]);
  });

  it("avisa quando a tarefa não existe", async () => {
    openAppAt("/tasks/outra");

    expect(await screen.findByText("Esta tarefa não existe mais")).not.toBeNull();
  });
});
