import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import {
  keepFlows,
  makeEdge,
  makeFlow,
  makeMilestoneTrigger,
  makeNode,
  makeNotice,
  recordedRun,
} from "@/tests/flows";
import { freezeDay, today } from "@/tests/freeze-day";
import { testNotifier } from "@/tests/notifier";
import { openAppAt } from "@/tests/open-app";

beforeEach(() => freezeDay());
afterEach(cleanup);

const noticeFlow = makeFlow(
  [makeMilestoneTrigger("in", "created"), makeNotice("out")],
  [makeEdge("in", "out")],
  { name: "Avisar" },
);

const noteFlow = makeFlow(
  [
    makeMilestoneTrigger("in", "created"),
    makeNode(
      "out",
      "milestone-action",
      {
        milestoneId: "casa",
        title: { from: "fixed", value: "Conferir a nota" },
        amount: { from: "field", name: "valor" },
      },
      true,
    ),
  ],
  [makeEdge("in", "out")],
  { name: "Nota" },
);
const paintData = { titulo: "Comprar tinta", valor: 240.5, tipo: "despesa" };

const answersSent = () => fakeApi.requestsTo("POST /flow-runs/answers").map(({ body }) => body);

describe("FlowsPage", () => {
  it("mostra a agenda e o GitHub por conectar, na aba Conexões", async () => {
    openAppAt("/flows");
    expect(await screen.findByRole("button", { name: "Montar um fluxo" })).not.toBeNull();
    expect(screen.queryByText("Google Agenda")).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Conexões" }));

    expect(await screen.findByText("Google Agenda")).not.toBeNull();
    expect(screen.getByRole("heading", { name: "TramaFlow" })).not.toBeNull();
    expect(await screen.findByLabelText("Chave de acesso")).not.toBeNull();
    expect(screen.getAllByRole("button", { name: "Conectar" })).toHaveLength(2);
  });

  it("liga e desliga um fluxo", async () => {
    const savedFlows = keepFlows({ ...noticeFlow, activeSince: null });
    openAppAt("/flows");

    fireEvent.click(await screen.findByRole("switch", { name: "Ligar: Avisar" }));
    await waitFor(() => expect(savedFlows()[0]?.activeSince).not.toBeNull());

    fireEvent.click(await screen.findByRole("switch", { checked: true }));
    await waitFor(() => expect(savedFlows()[0]?.activeSince).toBeNull());
  });

  it("diz por que não ligou quando o celular não deixa avisar", async () => {
    testNotifier.hasPermission = false;
    const savedFlows = keepFlows({ ...noticeFlow, activeSince: null });
    openAppAt("/flows");

    fireEvent.click(await screen.findByRole("switch"));

    expect(await screen.findByText(/não deixou o Prumo avisar/)).not.toBeNull();
    expect(savedFlows()[0]?.activeSince).toBeNull();
  });

  it("mostra a execução que falhou e pede para tentar só o que faltou", async () => {
    const failed = recordedRun(noteFlow, "failed", [
      { nodeId: "in", output: paintData },
      { nodeId: "out", status: "failed", failure: "invalid-data" },
    ]);
    fakeApi.answer("GET /flow-runs", 200, {
      today,
      recentRuns: [failed],
      runsAwaitingApproval: [],
    });
    fakeApi.answer("POST /flow-runs/answers", 204);
    openAppAt("/flows?view=runs");
    expect(await screen.findByText("Falhou")).not.toBeNull();
    expect(screen.getByText("O valor que chegou não serve.")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Tentar só o que faltou" }));

    await waitFor(() => expect(answersSent()).toEqual([{ answer: "retry", stepIds: ["run/out"] }]));
  });
});

describe("Os fluxos em Hoje", () => {
  const asking = recordedRun(noteFlow, "needs-approval", [
    { nodeId: "in", output: paintData },
    { nodeId: "out", status: "needs-approval", input: paintData },
  ]);

  it.each([
    ["Pode fazer", "approve"],
    ["Não fazer", "refuse"],
  ])("mostra o pedido de ok, e “%s” responde", async (name, answer) => {
    fakeApi.answer("GET /flow-runs", 200, {
      today,
      recentRuns: [asking],
      runsAwaitingApproval: [asking],
    });
    fakeApi.answer("POST /flow-runs/answers", 204);
    openAppAt("/");
    expect(
      await screen.findByText("Criar a tarefa “Conferir a nota”, com R$ 240,50 de despesa"),
    ).not.toBeNull();

    fakeApi.answer("GET /flow-runs", 200, { today, recentRuns: [], runsAwaitingApproval: [] });
    fireEvent.click(screen.getByRole("button", { name }));

    await waitFor(() => expect(screen.queryByText("Pede seu ok")).toBeNull());
    expect(answersSent()).toEqual([{ answer, stepIds: ["run/out"] }]);
  });

  it("no pedido de ok, diz quando a tarefa vai sem valor", async () => {
    const withoutMoney = { ...paintData, valor: null, tipo: null };
    const run = recordedRun(noteFlow, "needs-approval", [
      { nodeId: "in", output: withoutMoney },
      { nodeId: "out", status: "needs-approval", input: withoutMoney },
    ]);
    fakeApi.answer("GET /flow-runs", 200, { today, recentRuns: [], runsAwaitingApproval: [run] });
    openAppAt("/");

    expect(await screen.findByText("Criar a tarefa “Conferir a nota”, sem valor")).not.toBeNull();
  });
});

describe("Os avisos dos fluxos", () => {
  const notice = { id: "run/out", text: "Comprar tinta", showAt: null };

  it("mostra o que a API guardou e diz que recebeu", async () => {
    fakeApi.answer("GET /flow-notices", 200, { notices: [notice] });
    fakeApi.answer("POST /flow-notices/delivered", 204);
    openAppAt("/");

    await waitFor(() =>
      expect(fakeApi.requestsTo("POST /flow-notices/delivered")[0]?.body).toEqual({
        noticeIds: ["run/out"],
      }),
    );
    expect(testNotifier.sent).toEqual([notice]);
  });

  it("deixa guardado enquanto o celular não permite avisar", async () => {
    testNotifier.hasPermission = false;
    fakeApi.answer("GET /flow-notices", 200, { notices: [notice] });
    openAppAt("/");
    await screen.findByText("Nada para hoje");

    expect(testNotifier.sent).toEqual([]);
    expect(fakeApi.requestsTo("POST /flow-notices/delivered")).toEqual([]);
  });
});
