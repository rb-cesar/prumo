import type { FlowRun, FlowStep } from "trama-engine";
import { makeEdge, makeFlow, makeNode } from "trama-engine/testing";
import { describe, expect, it } from "vitest";
import { FixedClock } from "@/tests/fixed-clock";
import { TestDatabase } from "@/tests/test-database";
import { SqliteFlowRepository } from "./flow.repository";
import { SqliteFlowRunRepository } from "./flow-run.repository";

const clock = new FixedClock("2026-12-22");
const flow = makeFlow(
  [makeNode("in", "task-closed"), makeNode("out", "notify")],
  [makeEdge("in", "out")],
  { id: "notice" },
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
  input: { titulo: "Comprar tinta" },
  output: null,
  port: null,
  resumeAt: null,
  failure: null,
  failureDetail: null,
  ...fields,
});

async function createRepository(): Promise<SqliteFlowRunRepository> {
  const database = await TestDatabase.create();
  await new SqliteFlowRepository(database, clock).save(flow);
  return new SqliteFlowRunRepository(database, clock);
}

describe("SqliteFlowRunRepository", () => {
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
      makeStep({ id: "ready", status: "pending" }),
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
    expect((await runs.listUnfinishedRuns("notice")).map((run) => run.id)).toEqual(["20", "22"]);
  });
});
