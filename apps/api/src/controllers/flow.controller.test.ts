import {
  flowListResponseSchema,
  flowNoticeListResponseSchema,
  flowRunListResponseSchema,
} from "@prumo/shared/schemas/flow.schema";
import { hc } from "hono/client";
import { makeEdge, makeMilestoneTrigger, makeNode, makeNotice } from "trama-engine/testing";
import { describe, expect, it } from "vitest";
import type { AppType } from "../app.ts";
import { createTestApp } from "../tests/test-app.ts";

const id = "5d3b3f7e-2b1a-4f43-9a2f-6a0c3a3b9e21";
const taskId = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
const milestoneId = "7a1c2f64-9d0e-4f6b-8b0a-2c5d1e9f3a44";
const noticeDiagram = {
  nodes: [makeMilestoneTrigger("in", "created", milestoneId), makeNotice("out", undefined, true)],
  edges: [makeEdge("in", "out")],
};

async function setUp() {
  const { app, key } = await createTestApp();
  const client = hc<AppType>("http://api.test", {
    headers: { Authorization: `Bearer ${key}` },
    fetch: (input: string | URL | Request, init?: RequestInit) => app.request(input, init),
  });
  const param = { flowId: id };
  const flow = client.flows[":flowId"];
  return {
    client,
    flow,
    param,
    flows: async () => flowListResponseSchema.parse(await (await client.flows.$get()).json()).flows,
    runs: async () =>
      flowRunListResponseSchema.parse(await (await client["flow-runs"].$get()).json()),
    notices: async () =>
      flowNoticeListResponseSchema.parse(await (await client["flow-notices"].$get()).json())
        .notices,
    createFlow: () => client.flows.$post({ json: { id, name: " Avisar " } }),
    turn: (isOn: boolean) => flow.activity.$put({ param, json: { isOn } }),
  };
}

describe("/flows", () => {
  it("cria vazio e desligado, muda, liga, desliga e apaga", async () => {
    const { createFlow, flows, flow, param, turn } = await setUp();
    expect((await createFlow()).status).toBe(201);
    expect(await flows()).toEqual([
      { id, name: "Avisar", diagram: { nodes: [], edges: [] }, activeSince: null },
    ]);

    await flow.$patch({ param, json: { name: "Avisos", diagram: noticeDiagram } });
    expect((await turn(true)).status).toBe(204);
    expect(await flows()).toMatchObject([
      { name: "Avisos", diagram: noticeDiagram, activeSince: "2026-11-13T12:00:00.000Z" },
    ]);

    await turn(false);
    expect(await flows()).toMatchObject([{ activeSince: null }]);
    await flow.$delete({ param });
    expect(await flows()).toEqual([]);
  });

  it("não liga um fluxo incompleto nem mexe num que não existe", async () => {
    const { createFlow, turn } = await setUp();
    expect(await (await turn(true)).json()).toEqual({ reason: "flow-not-found" });
    await createFlow();
    const refused = await turn(true);
    expect(refused.status).toBe(422);
    expect(await refused.json()).toEqual({ reason: "no-input" });
  });

  it("recusa um nome em branco e um ajuste inválido", async () => {
    const { client, createFlow, flow, param } = await setUp();
    const nameless = await client.flows.$post({ json: { id, name: " " } });
    expect(await nameless.json()).toEqual({ reason: "name-required" });
    await createFlow();
    const diagram = { nodes: [makeNode("in", "schedule-trigger", { time: "25:00" })], edges: [] };
    expect(await (await flow.$patch({ param, json: { diagram } })).json()).toEqual({
      reason: "invalid-time",
    });
  });

  it("ensaia o código dos Nodes com o exemplo, sem gravar", async () => {
    const { client } = await setUp();
    const script = makeNode("js", "node", {
      inputs: [{ name: "valor", kind: "number", example: 240 }],
      body: "return { dobro: valor * 2 };",
      outputs: [{ name: "dobro", kind: "number" }],
    });
    const diagram = {
      nodes: [makeMilestoneTrigger("in", "created"), script],
      edges: [makeEdge("in", "js")],
    };
    const rehearsed = await (await client["flow-rehearsals"].$post({ json: { diagram } })).json();
    expect(rehearsed).toMatchObject({
      errorByNodeId: {},
      diagram: { nodes: [{}, { settings: { sampleOutput: { dobro: 480 } } }] },
    });
  });

  it("criar uma tarefa roda o fluxo; o ok manda o aviso, que o celular recebe uma vez", async () => {
    const { client, createFlow, flow, param, turn, runs, notices } = await setUp();
    await client.milestones.$post({ json: { id: milestoneId, title: "Reforma" } });
    await createFlow();
    await flow.$patch({ param, json: { diagram: noticeDiagram } });
    await turn(true);

    await client.tasks.$post({ json: { id: taskId, title: "Comprar tinta", milestoneId } });
    const [asking] = (await runs()).runsAwaitingApproval;
    expect(asking).toMatchObject({ run: { flowName: "Avisar", taskId, status: "needs-approval" } });
    const stepIds = [`${asking?.run.id}/out`];
    const answers = client["flow-runs"].answers;
    expect((await answers.$post({ json: { answer: "approve", stepIds } })).status).toBe(204);

    expect(await notices()).toMatchObject([{ text: "Comprar tinta", showAt: null }]);
    expect((await runs()).recentRuns).toMatchObject([{ run: { status: "done" } }]);
    await client["flow-notices"].delivered.$post({ json: { noticeIds: stepIds } });
    expect(await notices()).toEqual([]);

    const repeated = await answers.$post({ json: { answer: "approve", stepIds } });
    expect(await repeated.json()).toEqual({ reason: "step-not-waiting" });
  });
});

describe("POST /flows/:flowId/runs", () => {
  const manualDiagram = {
    nodes: [makeNode("in", "manual-trigger"), makeNotice("out", "Rodei")],
    edges: [makeEdge("in", "out")],
  };
  const requestId = "1c7d4a0e-5b2f-4d8a-9f31-6e2b8c4a7d90";

  it("roda na hora um fluxo desligado", async () => {
    const { createFlow, flow, param, runs, notices } = await setUp();
    await createFlow();
    await flow.$patch({ param, json: { diagram: manualDiagram } });

    const response = await flow.runs.$post({ param, json: { requestId } });

    expect(response.status).toBe(204);
    expect((await runs()).recentRuns).toHaveLength(1);
    expect(await notices()).toMatchObject([{ text: "Rodei" }]);
  });

  it("diz quando o Trigger só começa com um acontecimento", async () => {
    const { createFlow, flow, param } = await setUp();
    await createFlow();
    await flow.$patch({ param, json: { diagram: noticeDiagram } });

    const response = await flow.runs.$post({ param, json: { requestId } });

    expect(await response.json()).toEqual({ reason: "needs-event" });
  });
});
