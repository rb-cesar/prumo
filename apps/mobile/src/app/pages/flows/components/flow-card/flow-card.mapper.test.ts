import { describe, expect, it } from "vitest";
import {
  inspectedOf,
  makeEdge,
  makeFlow,
  makeMilestoneTrigger,
  makeNode,
  makeNotice,
} from "@/tests/flows";
import { flowCardMapper } from "./flow-card.mapper";
import { MINI_HEIGHT, MINI_WIDTH } from "./mini-diagram";

const viewOf = (flow: ReturnType<typeof makeFlow>) =>
  flowCardMapper.toView(flow, inspectedOf(flow));

const notify = { ...makeNotice("n"), position: { x: -100, y: 400 } };
const change = {
  ...makeNode("c", "task-action", { operation: "complete" }),
  position: { x: 100, y: 400 },
};

describe("flowCardMapper", () => {
  it("diz de onde vem e para onde vai, sem repetir", () => {
    const flow = makeFlow(
      [makeMilestoneTrigger("in", "closed"), notify, change, { ...notify, id: "n2" }],
      [makeEdge("in", "n"), makeEdge("in", "c"), makeEdge("in", "n2")],
    );

    expect(viewOf(flow)).toMatchObject({
      summary: "De Milestone para Aviso e Tarefa",
      isIncomplete: false,
      isOn: true,
    });
  });

  it("diz o que falta num fluxo incompleto", () => {
    expect(viewOf(makeFlow([], [], { activeSince: null }))).toMatchObject({
      summary: "Falta um Trigger: o que começa o fluxo?",
      isIncomplete: true,
      isOn: false,
      miniDiagram: { boxes: [], wires: [] },
    });
  });

  it("cabe o diagrama inteiro na miniatura", () => {
    const flow = makeFlow(
      [makeMilestoneTrigger("in", "closed"), notify, change],
      [makeEdge("in", "n"), makeEdge("in", "c")],
    );
    const { boxes, wires } = viewOf(flow).miniDiagram;

    expect(wires).toHaveLength(2);
    for (const { x, y } of boxes) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(MINI_WIDTH);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(MINI_HEIGHT);
    }
  });
});
