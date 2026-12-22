import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { freezeDay } from "@/tests/freeze-day";
import { openAppAt } from "@/tests/open-app";
import {
  expenseOf,
  makeMilestone,
  makeTask,
  savedMilestones,
  seedMilestones,
  seedTasks,
} from "@/tests/records";

beforeEach(async () => {
  freezeDay();
  await seedMilestones([makeMilestone({ dueDate: "2027-01-30" })]);
  await seedTasks([
    makeTask({ id: "Comprar tinta", milestoneId: "room", money: expenseOf(24000) }),
    makeTask({ id: "Medir as paredes", milestoneId: "room", closedDate: "2026-11-05" }),
    makeTask({ id: "Ligar para o banco" }),
  ]);
});
afterEach(cleanup);

describe("TasksPage", () => {
  it("resume cada milestone e conta as tarefas soltas", async () => {
    openAppAt("/tasks");

    const card = await screen.findByRole("link", { name: /Reforma do quarto/ });
    expect(card.textContent).toContain("até 30 jan");
    expect(card.textContent).toContain("1 de 2 tarefas");
    expect(card.textContent).toContain("R$ 240,00 a pagar");
    expect(screen.getByText("1 milestone aberto")).not.toBeNull();
    expect(screen.getByText("1 tarefa solta")).not.toBeNull();
  });

  it("tocar em Sem milestone mostra só as soltas", async () => {
    openAppAt("/tasks");

    fireEvent.click(await screen.findByRole("button", { name: /Sem milestone/ }));

    expect(await screen.findByText("Ligar para o banco")).not.toBeNull();
    expect(screen.queryByText("Comprar tinta")).toBeNull();
  });

  it("filtra as fechadas, e o endereço guarda o filtro", async () => {
    openAppAt("/tasks?view=all&filter=closed");

    expect(await screen.findByText("Fechada em 5 nov")).not.toBeNull();
    expect(screen.queryByText("Comprar tinta")).toBeNull();
  });

  it("cria um milestone e recusa um sem nome", async () => {
    openAppAt("/tasks");
    fireEvent.click(await screen.findByRole("button", { name: "Novo milestone" }));

    fireEvent.click(screen.getByRole("button", { name: "Criar milestone" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Dê um nome ao milestone.");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Viagem" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar milestone" }));

    expect(await screen.findByRole("link", { name: /Viagem/ })).not.toBeNull();
    expect(await savedMilestones()).toHaveLength(2);
  });
});
