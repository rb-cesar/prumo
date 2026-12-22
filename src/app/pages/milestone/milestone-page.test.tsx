import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { freezeDay, today } from "@/tests/freeze-day";
import { openAppAt } from "@/tests/open-app";
import {
  expenseOf,
  makeMilestone,
  makeTask,
  savedMilestones,
  savedTasks,
  seedMilestones,
  seedTasks,
} from "@/tests/records";

beforeEach(async () => {
  freezeDay();
  await seedMilestones([makeMilestone({ dueDate: "2027-01-30" })]);
  await seedTasks([
    makeTask({ id: "Comprar tinta", milestoneId: "room", money: expenseOf(24000) }),
    makeTask({
      id: "Comprar o piso",
      milestoneId: "room",
      money: expenseOf(128000),
      closedDate: "2026-11-12",
    }),
  ]);
});
afterEach(cleanup);

describe("MilestonePage", () => {
  it("mostra o andamento, o dinheiro e as tarefas abertas e fechadas", async () => {
    openAppAt("/milestones/room");

    expect(await screen.findByText("1 de 2 tarefas fechadas, até 30 jan")).not.toBeNull();
    for (const amount of ["R$ 1.520", "R$ 1.280", "R$ 240"]) {
      expect(screen.getByText(amount)).not.toBeNull();
    }
    expect(screen.getByRole("button", { name: "Fechar: Comprar tinta" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Reabrir: Comprar o piso" })).not.toBeNull();
    expect(screen.getByText("Pago em 12 nov")).not.toBeNull();
  });

  it("a tarefa criada aqui já nasce no milestone", async () => {
    openAppAt("/milestones/room");
    fireEvent.click(await screen.findByRole("button", { name: "Nova tarefa neste milestone" }));

    fireEvent.change(screen.getByLabelText("O que precisa ser feito?"), {
      target: { value: "Pintar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar tarefa" }));

    expect(await screen.findByRole("button", { name: "Fechar: Pintar" })).not.toBeNull();
    expect((await savedTasks()).at(-1)).toMatchObject({ title: "Pintar", milestoneId: "room" });
  });

  it("fecha o milestone", async () => {
    openAppAt("/milestones/room");

    fireEvent.click(await screen.findByRole("button", { name: "Fechar milestone" }));

    expect(await screen.findByRole("button", { name: "Reabrir milestone" })).not.toBeNull();
    expect(await savedMilestones()).toMatchObject([{ closedDate: today }]);
  });

  it("excluir pede dois toques, volta para Tarefas e deixa as tarefas soltas", async () => {
    openAppAt("/milestones/room");
    fireEvent.click(await screen.findByRole("button", { name: "Editar milestone" }));

    fireEvent.click(screen.getByRole("button", { name: "Excluir milestone" }));
    expect(await savedMilestones()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Toque de novo para excluir" }));

    expect(await screen.findByRole("heading", { name: "Tarefas" })).not.toBeNull();
    expect(await savedMilestones()).toEqual([]);
    expect(await savedTasks()).toMatchObject([{ milestoneId: null }, { milestoneId: null }]);
  });
});
