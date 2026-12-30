/* Fluxos para os testes de tela: uma API de mentira que guarda os fluxos, e execuções prontas. */

import type { RecordedRun } from "@prumo/shared/schemas/flow.schema";
import { type Flow, type FlowDiagram, inspectDiagram } from "trama-engine/editor";
import { makeFlow } from "trama-engine/testing";
import { type Answer, type ApiRequest, fakeApi } from "./fake-api";

export {
  makeEdge,
  makeFlow,
  makeMilestoneTrigger,
  makeNode,
  makeNotice,
} from "trama-engine/testing";

export const inspectedOf = (flow: Flow) => inspectDiagram(flow.diagram);

type FlowRequest = { id: string; name: string; diagram: FlowDiagram; isOn: boolean };

/** O objeto que o código de cada Node devolve, quando ele não usa a entrada. */
function returnedBy({ nodes }: FlowDiagram): Record<string, unknown> {
  return Object.fromEntries(
    nodes.flatMap((node) => {
      if (node.type !== "node" || node.settings.inputs.length > 0) return [];
      return [[node.id, new Function(node.settings.body)()]];
    }),
  );
}

/** A API passa a guardar os fluxos. Devolve como ler o que está guardado. */
export function keepFlows(...seeds: Flow[]): () => Flow[] {
  let flows = seeds;
  const change = (id: string, fields: Partial<Flow>) => {
    flows = flows.map((flow) => (flow.id === id ? { ...flow, ...fields } : flow));
  };
  function answer({ endpoint, body }: ApiRequest): Answer | null {
    const request = body as FlowRequest;
    const [, method, id = "", part] = /^(\w+) \/flows\/?([^/]*)\/?(\w*)$/.exec(endpoint) ?? [];
    if (endpoint === "POST /flow-rehearsals") {
      const steps = request.diagram.nodes.map((node) => ({
        nodeId: node.id,
        input: { titulo: "Aluguel" },
        output: { titulo: "Aluguel" },
        error: null,
      }));
      const returnedByNodeId = returnedBy(request.diagram);
      const answered = { diagram: request.diagram, errorByNodeId: {}, returnedByNodeId, steps };
      return { status: 200, body: answered };
    }
    if (method === undefined) return null;
    if (method === "GET") return { status: 200, body: { flows } };
    if (part === "runs") return { status: 204 };
    if (method === "POST") {
      const { id: newId, name } = request;
      flows = [...flows, makeFlow([], [], { id: newId, name, activeSince: null })];
    }
    if (method === "PATCH") change(id, request);
    if (part === "activity") {
      const flow = flows.find((candidate) => candidate.id === id);
      const problem = flow === undefined ? null : inspectedOf(flow).problem;
      if (request.isOn && problem !== null) {
        return { status: 422, body: { reason: problem.reason } };
      }
      change(id, { activeSince: request.isOn ? new Date().toISOString() : null });
    }
    if (method === "DELETE") flows = flows.filter((flow) => flow.id !== id);
    return { status: method === "POST" ? 201 : 204 };
  }
  fakeApi.answerWith(answer);
  return () => flows;
}

/** Uma execução com os passos dados, na situação pedida. */
export function recordedRun(
  flow: Flow,
  status: RecordedRun["run"]["status"],
  steps: Array<Partial<RecordedRun["steps"][number]["step"]> & { nodeId: string }>,
): RecordedRun {
  return {
    run: {
      id: "run",
      flowId: flow.id,
      flowName: flow.name,
      diagram: flow.diagram,
      taskId: null,
      status,
      startedAt: new Date().toISOString(),
    },
    steps: steps.map((step) => ({
      node: flow.diagram.nodes.find(
        (node) => node.id === step.nodeId,
      ) as RecordedRun["steps"][number]["node"],
      step: {
        id: `run/${step.nodeId}`,
        runId: "run",
        status: "done",
        input: {},
        output: null,
        port: null,
        resumeAt: null,
        failure: null,
        failureDetail: null,
        ...step,
      },
    })),
  };
}
