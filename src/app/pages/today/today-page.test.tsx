import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { freezeDay, today } from "@/tests/freeze-day";
import { openAppAt } from "@/tests/open-app";
import { expenseOf, makeTask, savedTasks, seedTasks } from "@/tests/records";

beforeEach(() => freezeDay());
afterEach(cleanup);

describe("TodayPage", () => {
  it("mostra o dia, quanto dá para gastar e só as tarefas de hoje e atrasadas", async () => {
    await seedTasks([
      makeTask({ id: "Pagar a luz", dueDate: today, money: expenseOf(18740) }),
      makeTask({ id: "Enviar documentos", dueDate: "2026-11-12" }),
      makeTask({ id: "Comprar tinta", dueDate: "2026-11-14" }),
    ]);

    openAppAt("/");

    expect(await screen.findByText("Pagar a luz")).not.toBeNull();
    expect(screen.getByText("sexta, 13 de novembro")).not.toBeNull();
    expect(screen.getByText("Atrasada 1 dia")).not.toBeNull();
    expect(screen.getByText("a pagar")).not.toBeNull();
    expect(screen.queryByText("Comprar tinta")).toBeNull();
    // Os R$ 2.850 do dia a dia divididos pelos 18 dias que faltam.
    expect(screen.getByRole("link", { name: /Pode gastar hoje/ }).textContent).toContain(
      "R$ 158,33",
    );
  });

  it("fechar a última tarefa a tira da lista, e Desfazer a traz de volta", async () => {
    await seedTasks([makeTask({ id: "Pagar a luz", dueDate: today })]);
    openAppAt("/");

    fireEvent.click(await screen.findByRole("button", { name: "Fechar: Pagar a luz" }));

    expect(await screen.findByText("Nada para hoje")).not.toBeNull();
    expect(await savedTasks()).toMatchObject([{ status: "closed", closedDate: today }]);

    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));

    expect(await screen.findByRole("button", { name: "Fechar: Pagar a luz" })).not.toBeNull();
    await waitFor(() => expect(screen.queryByText("Desfazer")).toBeNull());
  });
});
