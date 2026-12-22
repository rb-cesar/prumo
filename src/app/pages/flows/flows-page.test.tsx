import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createTaskAndRunFlows,
  makeEdge,
  makeFlow,
  makeNode,
  savedFlows,
  seedFlows,
} from "@/tests/flows";
import { freezeDay } from "@/tests/freeze-day";
import { testNotifier } from "@/tests/notifier";
import { openAppAt } from "@/tests/open-app";
import { expenseOf, savedTasks } from "@/tests/records";

beforeEach(() => freezeDay("2026-12-22"));
afterEach(cleanup);

const noticeFlow = makeFlow(
  [makeNode("in", "task-created"), makeNode("out", "notify")],
  [makeEdge("in", "out")],
  { name: "Avisar" },
);

/** Uma tarefa com valor cria outra, e a saída pede o ok. */
async function runCreatingFlow() {
  await seedFlows(
    makeFlow(
      [
        makeNode("in", "task-created"),
        {
          ...makeNode("out", "create-task", {
            title: "Conferir a nota",
            hasReceivedMoney: true,
          }),
          asksFirst: true,
        },
      ],
      [makeEdge("in", "out")],
      { name: "Nota" },
    ),
  );
  await createTaskAndRunFlows({
    id: "paint",
    title: "Comprar tinta",
    money: expenseOf(24050),
  });
}

describe("FlowsPage", () => {
  it("liga e desliga um fluxo", async () => {
    await seedFlows({ ...noticeFlow, activeSince: null });
    openAppAt("/flows");

    fireEvent.click(await screen.findByRole("switch", { name: "Ligar: Avisar" }));
    await waitFor(async () => expect((await savedFlows())[0]?.activeSince).not.toBeNull());

    fireEvent.click(await screen.findByRole("switch", { checked: true }));
    await waitFor(async () => expect((await savedFlows())[0]?.activeSince).toBeNull());
  });

  it("diz por que não ligou quando o celular não deixa avisar", async () => {
    testNotifier.isAllowed = false;
    await seedFlows({ ...noticeFlow, activeSince: null });
    openAppAt("/flows");

    fireEvent.click(await screen.findByRole("switch"));

    expect(await screen.findByText(/não deixou o Prumo avisar/)).not.toBeNull();
    expect((await savedFlows())[0]?.activeSince).toBeNull();
  });

  it("mostra a execução que falhou e tenta de novo só o que faltou", async () => {
    testNotifier.isAllowed = false;
    await seedFlows(noticeFlow);
    await createTaskAndRunFlows({ id: "paint", title: "Comprar tinta" });
    openAppAt("/flows?view=runs");
    expect(await screen.findByText("Falhou")).not.toBeNull();

    testNotifier.isAllowed = true;
    fireEvent.click(screen.getByRole("button", { name: "Tentar só o que faltou" }));

    expect(await screen.findByText("Feito")).not.toBeNull();
    expect(screen.getByText("Aviso: Comprar tinta.")).not.toBeNull();
    expect(testNotifier.sent).toHaveLength(1);
  });
});

describe("Os pedidos de ok em Hoje", () => {
  it("só cria a tarefa depois do ok, e conta em Aconteceu sozinho", async () => {
    await runCreatingFlow();
    openAppAt("/");

    expect(
      await screen.findByText("Criar a tarefa “Conferir a nota”, com R$ 240,50 de despesa"),
    ).not.toBeNull();
    expect(await savedTasks()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Pode fazer" }));

    expect(await screen.findByText("Tarefa criada: Conferir a nota.")).not.toBeNull();
    expect(screen.queryByText("Pede seu ok")).toBeNull();
    expect((await savedTasks())[1]).toMatchObject({ money: expenseOf(24050) });
  });

  it("não faz nada quando a pessoa recusa", async () => {
    await runCreatingFlow();
    openAppAt("/");

    fireEvent.click(await screen.findByRole("button", { name: "Não fazer" }));

    await waitFor(() => expect(screen.queryByText("Pede seu ok")).toBeNull());
    expect(await savedTasks()).toHaveLength(1);
  });
});
