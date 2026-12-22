import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { freezeDay, today } from "@/tests/freeze-day";
import { openAppAt } from "@/tests/open-app";
import { expenseOf, incomeOf, makeTask, savedTasks, seedTasks } from "@/tests/records";

beforeEach(() => freezeDay());
afterEach(cleanup);

describe("MoneyPage", () => {
  it("é uma visão das tarefas com valor: abertas a pagar, fechadas pagas", async () => {
    await seedTasks([
      makeTask({ id: "Pagar a luz", dueDate: today, money: expenseOf(18740, "housing") }),
      makeTask({ id: "Feira", money: expenseOf(4500, "groceries"), closedDate: today }),
      makeTask({ id: "Salário", money: incomeOf(620000), closedDate: "2026-11-05" }),
      makeTask({ id: "Ligar para o banco", dueDate: today }),
    ]);

    openAppAt("/money");

    const pending = await screen.findByRole("link", { name: /Pagar a luz/ });
    expect(pending.textContent).toContain("a pagar");
    expect(screen.getByRole("link", { name: /Feira/ }).textContent).toContain("pago");
    expect(screen.getByRole("link", { name: /Salário/ }).textContent).toContain("recebido");
    expect(screen.queryByText("Ligar para o banco")).toBeNull();
    expect(screen.getByText("Saldo em conta").parentElement?.textContent).toContain("R$ 6.155");
  });

  it("tocar num envelope mostra só o que foi pago nele", async () => {
    await seedTasks([
      makeTask({ id: "Feira", money: expenseOf(4500, "groceries"), closedDate: today }),
      makeTask({ id: "Cinema", money: expenseOf(4000, "leisure"), closedDate: today }),
    ]);
    openAppAt("/money");

    fireEvent.click(await screen.findByRole("button", { name: /^Mercado/ }));

    expect(await screen.findByRole("heading", { name: "Pago em Mercado" })).not.toBeNull();
    expect(screen.queryByText("Cinema")).toBeNull();
  });

  it("um gasto novo é uma tarefa que já nasce paga", async () => {
    openAppAt("/money");
    fireEvent.click(await screen.findByRole("button", { name: "Novo gasto" }));
    const sheet = within(screen.getByRole("dialog"));
    fireEvent.change(sheet.getByLabelText("O que precisa ser feito?"), {
      target: { value: "Padaria" },
    });

    fireEvent.change(sheet.getByLabelText("Valor"), { target: { value: "abc" } });
    fireEvent.click(sheet.getByRole("button", { name: "Criar tarefa" }));
    expect((await sheet.findByRole("alert")).textContent).toContain("O valor não parece certo");

    fireEvent.change(sheet.getByLabelText("Valor"), { target: { value: "12,50" } });
    fireEvent.click(sheet.getByRole("button", { name: "Criar tarefa" }));

    expect(await screen.findByRole("link", { name: /Padaria/ })).not.toBeNull();
    expect(await savedTasks()).toMatchObject([
      { status: "closed", closedDate: today, money: expenseOf(1250) },
    ]);
  });
});
