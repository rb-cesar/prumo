import { type FlowRun, type FlowStep, flowSchema } from "trama-engine";
import {
  makeEdge,
  makeFlow,
  makeMilestoneTrigger,
  makeNode,
  makeNotice,
} from "trama-engine/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { taskCreationEvents } from "../helpers/task-events.ts";
import { EventMapper } from "../mappers/event.mapper.ts";
import { FlowMapper } from "../mappers/flow.mapper.ts";
import { FlowNoticeMapper } from "../mappers/flow-notice.mapper.ts";
import { FlowRunMapper } from "../mappers/flow-run.mapper.ts";
import { FlowStepMapper } from "../mappers/flow-step.mapper.ts";
import { TaskMapper } from "../mappers/task.mapper.ts";
import { task } from "../tests/tasks.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import { PostgresEventRepository } from "./event.repository.ts";
import { PostgresFlowRepository } from "./flow.repository.ts";
import { PostgresFlowNoticeRepository } from "./flow-notice.repository.ts";
import { PostgresFlowRunRepository } from "./flow-run.repository.ts";
import { PostgresTaskRepository } from "./task.repository.ts";

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.drop());
beforeEach(async () => {
  await testDatabase.database`TRUNCATE flows, flow_runs, flow_steps, flow_notices, events, tasks CASCADE`;
});

const flow = makeFlow(
  [
    makeMilestoneTrigger("in", "closed"),
    // A ordem dos campos do exemplo é a dos argumentos do script: o banco não pode trocá-la.
    makeNode("js", "node", { body: "return {};", sampleOutput: { valor: 1, titulo: "x" } }),
    makeNotice("out"),
  ],
  [makeEdge("in", "js"), makeEdge("js", "out")],
  { id: "5d3b3f7e-2b1a-4f43-9a2f-6a0c3a3b9e21" },
);

const makeRun = (fields: Partial<FlowRun> = {}): FlowRun => ({
  id: "run",
  flowId: flow.id,
  flowName: flow.name,
  diagram: flow.diagram,
  taskId: null,
  status: "running",
  startedAt: "2026-12-22T12:00:00.000Z",
  ...fields,
});

const makeStep = (fields: Partial<FlowStep> = {}): FlowStep => ({
  id: "run/in",
  runId: "run",
  nodeId: "in",
  status: "pending",
  input: { valor: 2, titulo: "Comprar tinta" },
  output: null,
  port: null,
  resumeAt: null,
  failure: null,
  failureDetail: null,
  ...fields,
});

const flowsOf = () => new PostgresFlowRepository(testDatabase.database, new FlowMapper());

describe("PostgresFlowRepository", () => {
  it("guarda o fluxo inteiro, com os campos na mesma ordem", async () => {
    const flows = flowsOf();
    await flows.add({ ...flow, activeSince: null });
    await flows.save(flow);
    await flows.add({ ...flow, name: "Repetido" });

    expect(JSON.stringify(await flows.list())).toBe(JSON.stringify([flowSchema.parse(flow)]));
    expect(await flows.listActive()).toEqual([flow]);
  });

  it("não acha o excluído", async () => {
    const flows = flowsOf();
    await flows.add(flow);
    await flows.remove(flow.id);
    expect([await flows.findById(flow.id), await flows.list()]).toEqual([null, []]);
  });
});

describe("PostgresFlowRunRepository", () => {
  async function createRepository() {
    await flowsOf().add(flow);
    return new PostgresFlowRunRepository(
      testDatabase.database,
      new FlowRunMapper(),
      new FlowStepMapper(),
    );
  }

  it("começa uma execução uma vez só", async () => {
    const runs = await createRepository();

    expect(await runs.begin(makeRun(), makeStep())).toBe(true);
    expect(await runs.begin(makeRun(), makeStep())).toBe(false);

    expect(await runs.findRun("run")).toEqual(makeRun());
    expect(await runs.listSteps("run")).toEqual([makeStep()]);
  });

  it("guarda o que o passo entregou", async () => {
    const runs = await createRepository();
    await runs.begin(makeRun(), makeStep());
    const done = makeStep({ status: "done", output: { titulo: "Tinta" }, port: "out" });

    await runs.saveStep(done);

    expect(await runs.findStep("run/in")).toEqual(done);
  });

  it("dá para andar com o que está na fila e com a espera que já venceu", async () => {
    const runs = await createRepository();
    await runs.begin(makeRun(), makeStep({ status: "done" }));
    await runs.addSteps([
      makeStep({ id: "ready" }),
      makeStep({ id: "past", status: "waiting", resumeAt: "2026-12-22T11:00:00.000Z" }),
      makeStep({ id: "future", status: "waiting", resumeAt: "2026-12-22T13:00:00.000Z" }),
      makeStep({ id: "asks", status: "needs-approval" }),
    ]);

    const due = await runs.listDueSteps(new Date("2026-12-22T12:00:00.000Z"));

    expect(due.map((step) => step.id)).toEqual(["ready", "past"]);
  });

  it("lista as mais novas primeiro, até o limite, e as que esperam o ok", async () => {
    const runs = await createRepository();
    for (const day of ["20", "21", "22"]) {
      const run = makeRun({ id: day, startedAt: `2026-12-${day}T12:00:00.000Z` });
      await runs.begin(run, makeStep({ id: `${day}/in`, runId: day }));
    }
    await runs.saveRunStatus("20", "needs-approval");
    await runs.saveRunStatus("21", "done");

    expect((await runs.listRecent(2)).map((run) => run.id)).toEqual(["22", "21"]);
    expect((await runs.listAwaitingApproval()).map((run) => run.id)).toEqual(["20"]);
    expect((await runs.listUnfinishedRuns(flow.id)).map((run) => run.id)).toEqual(["22", "20"]);
    expect((await runs.listStepsOf(["20", "22"])).map((step) => step.id)).toEqual([
      "20/in",
      "22/in",
    ]);
  });
});

describe("PostgresFlowNoticeRepository", () => {
  it("entrega cada aviso uma vez", async () => {
    const notices = new PostgresFlowNoticeRepository(testDatabase.database, new FlowNoticeMapper());
    const now = { id: "a", text: "Agora", showAt: null };
    const later = { id: "b", text: "Depois", showAt: "2026-12-22T21:00:00.000Z" };
    for (const notice of [now, later, now]) await notices.add(notice);
    expect(await notices.listUndelivered()).toEqual([now, later]);

    await notices.markDelivered(["a"]);
    await notices.add(now);

    expect(await notices.listUndelivered()).toEqual([later]);
  });
});

describe("PostgresEventRepository", () => {
  it("diz aos fluxos o que aconteceu, uma vez só", async () => {
    const events = new PostgresEventRepository(testDatabase.database, new EventMapper());
    const tasks = new PostgresTaskRepository(testDatabase.database, new TaskMapper(), events);
    const paid = task({ closedDate: "2026-12-22" });
    await tasks.add([{ task: paid, events: taskCreationEvents(paid, "person") }]);
    const [created, closed] = await events.listUnreadByFlows();
    expect([created?.type, closed?.type]).toEqual(["task.created", "task.closed"]);

    await events.markReadByFlows(created?.sequence ?? 0);

    expect(await events.listUnreadByFlows()).toEqual([closed]);
  });

  it("entrega os últimos acontecimentos, do mais novo para o mais antigo", async () => {
    const events = new PostgresEventRepository(testDatabase.database, new EventMapper());
    const tasks = new PostgresTaskRepository(testDatabase.database, new TaskMapper(), events);
    const paid = task({ closedDate: "2026-12-22" });
    await tasks.add([{ task: paid, events: taskCreationEvents(paid, "chat") }]);

    const [newest] = await events.listRecent(1);

    expect(newest).toMatchObject({ type: "task.closed", actor: "chat" });
  });
});
