import type { ServiceTools } from "trama-engine";
import { describe, expect, it } from "vitest";
import { DirectActionService } from "../services/direct-action.service.ts";
import { createTestApp } from "../tests/test-app.ts";
import { dispatch } from "./dispatch.ts";
import { createTools } from "./tools.ts";

async function setUp(...plans: unknown[]) {
  /** O que o modelo escreveria, uma resposta por chamada, e o que ele recebeu de volta. */
  const written = [...plans];
  const refusals: unknown[] = [];
  const writePlan = async (refused?: unknown) => {
    if (refused) refusals.push(refused);
    return written.length > 1 ? written.shift() : written[0];
  };
  const { taskService, milestoneService, planBuilder, app, key } = await createTestApp();
  const removed: string[] = [];
  const serviceTools = {
    now: () => new Date(),
    calendar: {
      remove: async (event: string) => {
        removed.push(event);
        return "done" as const;
      },
    },
  } as unknown as ServiceTools;
  const directActions = new DirectActionService(planBuilder, serviceTools);
  const tools = createTools({
    taskService,
    milestoneService,
    planBuilder,
    writePlan,
    directActions,
  });
  const call = (name: string, input: unknown, id: string = crypto.randomUUID()) =>
    dispatch(tools, { id, name, input }) as Promise<Record<string, unknown>>;
  return { tools, call, taskService, milestoneService, app, key, refusals, removed };
}

describe("dispatch", () => {
  it("cria o milestone e a tarefa dentro dele, com o valor", async () => {
    const { call, milestoneService } = await setUp();
    const { id: milestoneId } = await call("create_milestone", { title: "App novo" });

    await call("create_task", {
      title: "Revisar o login",
      milestoneId,
      money: { amountInCents: 12000, direction: "expense" },
    });

    expect((await milestoneService.list()).milestones[0]).toMatchObject({
      title: "App novo",
      taskCount: 1,
      expense: { openInCents: 12000 },
    });
  });

  it("no serviço de fora, só o que apaga espera o ok", async () => {
    const { tools, call, removed } = await setUp();
    const needs = tools.use_service?.needsApproval as (input: object) => boolean;
    const deletion = { action: "calendar-action:delete", params: { event: "c1|e1" } };

    expect(needs(deletion)).toBe(true);
    expect(needs({ action: "calendar-action:create", params: {} })).toBe(false);
    expect(await call("use_service", deletion)).toMatchObject({ action: deletion.action });
    expect(removed).toEqual(["c1|e1"]);
  });

  it("não cria duas vezes o mesmo pedido", async () => {
    const { call, taskService } = await setUp();
    await call("create_task", { title: "Pagar internet" }, "pedido-1");
    await call("create_task", { title: "Pagar internet" }, "pedido-1");

    expect((await taskService.list()).tasks).toHaveLength(1);
  });

  it("acha pelo nome e soma o que falta pagar", async () => {
    const { call } = await setUp();
    const money = { amountInCents: 22000, direction: "expense" };
    await call("create_task", { title: "Pagar energia", money });
    await call("create_task", { title: "Trocar o filtro" });

    expect(await call("list_tasks", { search: "energia" })).toMatchObject({
      count: 1,
      openExpenseInCents: 22000,
      tasks: [{ title: "Pagar energia" }],
    });
  });

  it("muda, conclui e apaga, e devolve o que havia antes", async () => {
    const { call, taskService } = await setUp();
    const { id: taskId } = await call("create_task", { title: "Pagar internet" });

    expect(await call("edit_task", { taskId, dueDate: "2026-11-20" })).toMatchObject({
      before: { title: "Pagar internet", dueDate: null },
    });
    expect(await call("close_task", { taskId })).toMatchObject({ changed: true });
    expect(await call("delete_task", { taskId })).toMatchObject({ title: "Pagar internet" });
    expect((await taskService.list()).tasks).toEqual([]);
  });

  it("muda, conclui e apaga um milestone; as tarefas dele ficam soltas", async () => {
    const { call, milestoneService } = await setUp();
    const { id: milestoneId } = await call("create_milestone", { title: "Casa" });
    await call("create_task", { title: "Pintar", milestoneId });

    await call("edit_milestone", { milestoneId, title: "Casa nova" });
    await call("close_milestone", { milestoneId });
    expect(await call("list_milestones", {})).toMatchObject({
      milestones: [{ title: "Casa nova" }],
    });
    await call("delete_milestone", { milestoneId });

    expect(await milestoneService.list()).toMatchObject({ milestones: [], looseOpenCount: 1 });
  });

  it("devolve o motivo em vez de falhar", async () => {
    const { call } = await setUp();
    expect(await call("voar", {})).toEqual({ error: "tool-not-found" });
    expect(await call("create_task", { title: " " })).toEqual({ error: "title-required" });
    expect(await call("close_task", { taskId: crypto.randomUUID() })).toEqual({
      error: "task-not-found",
    });
  });

  it("só apagar pede ok", async () => {
    const { tools } = await setUp();
    const asking = Object.entries(tools).filter(([, tool]) => tool.needsApproval);

    expect(Object.keys(tools)).toHaveLength(12);
    // Em `use_service`, depende do pedido.
    expect(asking.map(([name]) => name)).toEqual([
      "delete_task",
      "use_service",
      "delete_milestone",
    ]);
  });

  it("propõe uma automação sem criar, e o toque cria e liga", async () => {
    const plan = {
      name: "Revisão semanal",
      trigger: { action: "schedule-trigger:start", params: { time: "18:00", weekdays: ["sexta"] } },
      steps: [{ action: "task-action:create", params: { title: "Revisar a semana" } }],
    };
    const { call, app, key } = await setUp(plan);
    const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
    const flows = async () =>
      ((await (await app.request("/flows", { headers })).json()) as { flows: unknown[] }).flows;

    const proposal = await call("propose_automation", {});
    expect(await flows()).toEqual([]);

    const body = JSON.stringify({ id: proposal.planId, plan, isOn: true });
    const answer = await app.request("/flow-plans", { method: "POST", headers, body });

    expect(answer.status).toBe(201);
    expect(await flows()).toMatchObject([{ id: proposal.planId, name: "Revisão semanal" }]);
    expect((await flows()) as { activeSince: string | null }[]).not.toMatchObject([
      { activeSince: null },
    ]);
  });

  it("tenta corrigir uma vez e, se ainda falta, devolve o que falta", async () => {
    const plan = {
      name: "x",
      trigger: { action: "schedule-trigger:start" },
      steps: [{ action: "task-action:create" }],
    };
    const { call, refusals } = await setUp(plan);

    const answer = await call("propose_automation", {});

    expect(refusals).toHaveLength(1);
    expect(answer.problems).toContain("Criar tarefa: falta nome.");
  });
});
