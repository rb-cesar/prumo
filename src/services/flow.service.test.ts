import { makeEdge, makeFlow, makeNode } from "trama-engine/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { savedFlows, seedFlows } from "@/tests/flows";
import { freezeDay } from "@/tests/freeze-day";
import { testNotifier } from "@/tests/notifier";
import { FlowService } from "./flow.service";

const now = new Date("2026-12-22T12:00:00").toISOString();
const nodes = [makeNode("in", "task-closed"), makeNode("out", "notify")];
const edges = [makeEdge("in", "out")];
const off = { activeSince: null };

function setUp() {
  const cancelledFlowIds: string[] = [];
  const flowService = new FlowService({
    cancelRunsOf: async (flowId) => {
      cancelledFlowIds.push(flowId);
    },
  });
  return { flowService, cancelledFlowIds };
}

beforeEach(() => freezeDay("2026-12-22"));

describe("FlowService", () => {
  it("cria um fluxo vazio e desligado", async () => {
    await setUp().flowService.create({ id: "f", name: " Avisos " });

    expect(await savedFlows()).toEqual([
      { id: "f", name: "Avisos", diagram: { nodes: [], edges: [] }, activeSince: null },
    ]);
  });

  it("recusa um nome em branco", async () => {
    await expect(setUp().flowService.create({ id: "f", name: "  " })).rejects.toThrow(
      "name-required",
    );
  });

  it("liga um fluxo completo, que passa a observar de agora", async () => {
    await seedFlows(makeFlow(nodes, edges, off));

    await setUp().flowService.turnOn("flow");

    expect((await savedFlows())[0]?.activeSince).toBe(now);
  });

  it("não liga um fluxo incompleto", async () => {
    await seedFlows(makeFlow(nodes, [], off));

    await expect(setUp().flowService.turnOn("flow")).rejects.toThrow("no-output");
  });

  it("não liga um fluxo que avisa quando o celular não deixa avisar", async () => {
    await seedFlows(makeFlow(nodes, edges, off));
    testNotifier.isAllowed = false;

    await expect(setUp().flowService.turnOn("flow")).rejects.toThrow("notices-not-allowed");
    expect((await savedFlows())[0]?.activeSince).toBeNull();
  });

  it("volta a observar de agora quando o diagrama de um fluxo ligado muda", async () => {
    await seedFlows(makeFlow(nodes, edges, { activeSince: "2026-12-01T00:00:00.000Z" }));

    await setUp().flowService.saveDiagram("flow", { nodes, edges: [] });

    expect((await savedFlows())[0]).toMatchObject({ activeSince: now, diagram: { edges: [] } });
  });

  it("para o que estava em andamento ao desligar e ao apagar", async () => {
    await seedFlows(makeFlow(nodes, edges));
    const { flowService, cancelledFlowIds } = setUp();

    await flowService.turnOff("flow");
    expect((await savedFlows())[0]?.activeSince).toBeNull();
    await flowService.remove("flow");

    expect(await savedFlows()).toEqual([]);
    expect(cancelledFlowIds).toEqual(["flow", "flow"]);
  });

  it("recusa mexer num fluxo que não existe", async () => {
    await expect(setUp().flowService.rename("nada", "Nome")).rejects.toThrow("flow-not-found");
  });
});
