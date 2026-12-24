import { makeEdge, makeFlow, makeMilestoneTrigger, makeNotice } from "trama-engine/testing";
import { describe, expect, it } from "vitest";
import { InMemoryFlowRepository } from "../repositories/flow.repository.ts";
import { FixedClock } from "../tests/fixed-clock.ts";
import { FlowService } from "./flow.service.ts";

const longAgo = "2026-12-01T00:00:00.000Z";
const nodes = [makeMilestoneTrigger("in", "closed"), makeNotice("out")];
const edges = [makeEdge("in", "out")];

async function setUp() {
  const flowRepository = new InMemoryFlowRepository();
  await flowRepository.add(makeFlow(nodes, edges, { activeSince: longAgo }));
  const cancelledFlowIds: string[] = [];
  const canceller = {
    cancelRunsOf: async (flowId: string) => {
      cancelledFlowIds.push(flowId);
    },
  };
  const scripts = { run: async () => ({ ok: true, output: {} }) as const };
  return {
    flowService: new FlowService(flowRepository, canceller, scripts, new FixedClock("2026-12-22")),
    activeSince: async () => (await flowRepository.findById("flow"))?.activeSince,
    cancelledFlowIds,
  };
}

describe("FlowService", () => {
  it("volta a observar de agora só quando o diagrama de um fluxo ligado muda", async () => {
    const { flowService, activeSince } = await setUp();
    await flowService.edit("flow", { name: "Outro", diagram: { nodes, edges } });
    await flowService.turnOn("flow");
    expect(await activeSince()).toBe(longAgo);

    await flowService.edit("flow", { diagram: { nodes, edges: [] } });
    expect(await activeSince()).toBe("2026-12-22T12:00:00.000Z");
  });

  it("para o que estava em andamento ao desligar e ao apagar", async () => {
    const { flowService, cancelledFlowIds } = await setUp();
    await flowService.turnOff("flow");
    await flowService.remove("flow");
    expect(cancelledFlowIds).toEqual(["flow", "flow"]);
  });
});
