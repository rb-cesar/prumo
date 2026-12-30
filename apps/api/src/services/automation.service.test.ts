import { createTaskRequestSchema } from "@prumo/shared/schemas/task.schema";
import type { Flow } from "trama-engine";
import {
  makeEdge,
  makeFlow,
  makeMilestoneTrigger,
  makeNode,
  makeNotice,
} from "trama-engine/testing";
import { describe, expect, it } from "vitest";
import { createTestAutomation } from "../tests/automation.ts";
import { milestone } from "../tests/tasks.ts";

const paintId = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
const room = milestone({ title: "Reforma do quarto" });
const paint = {
  id: paintId,
  title: "Comprar tinta",
  milestoneId: room.id,
  dueDate: "2026-12-22",
  money: { amountInCents: 24050, direction: "expense", envelopeId: null },
} as const;

async function setUp(...flows: Flow[]) {
  const test = createTestAutomation();
  await test.milestoneRepository.add(room, []);
  for (const flow of flows) await test.flowRepository.add(flow);
  return {
    ...test,
    createPaint: (changes: { closedDate?: string } = {}) =>
      test.taskService.create(createTaskRequestSchema.parse({ ...paint, ...changes })),
    noticeTexts: async () =>
      (await test.flowNoticeRepository.listUndelivered()).map((notice) => notice.text),
    firstRun: async () => (await test.flowRunRepository.listRecent(1))[0],
  };
}

/** Tarefa fechada → aviso com o título. */
const noticeFlow = (fields: Partial<Flow> = {}) =>
  makeFlow(
    [makeMilestoneTrigger("in", "closed", room.id), makeNotice("out")],
    [makeEdge("in", "out")],
    fields,
  );

/** Tarefa criada → muda o prazo, com ok. */
const askingFlow = makeFlow(
  [
    makeMilestoneTrigger("in", "created", room.id),
    makeNode(
      "out",
      "task-action",
      { operation: "change-due-date", value: { from: "fixed", value: "2026-12-23" } },
      true,
    ),
  ],
  [makeEdge("in", "out")],
);

describe("AutomationService", () => {
  it("roda o fluxo quando a pessoa fecha a tarefa, e uma vez só", async () => {
    const { automation, taskService, createPaint, noticeTexts } = await setUp(noticeFlow());
    await createPaint();
    await taskService.changeStatus(paintId, "closed");

    await automation.catchUp();
    await automation.catchUp();

    expect(await noticeTexts()).toEqual(["Comprar tinta"]);
  });

  it("não roda um fluxo desligado, nem depois com o que já passou", async () => {
    const { automation, flowRepository, createPaint, noticeTexts } = await setUp(
      noticeFlow({ activeSince: null }),
    );
    await createPaint({ closedDate: "2026-12-22" });
    await automation.catchUp();
    await flowRepository.save(noticeFlow());

    await automation.catchUp();

    expect(await noticeTexts()).toEqual([]);
  });

  it("entrega ao Node os dados da tarefa, com o valor em reais e o nome do milestone", async () => {
    const names = ["titulo", "valor", "tipo", "prazo", "prioridade", "milestone"];
    const inputs = names.map((name) => ({
      name,
      kind: name === "valor" ? ("number" as const) : ("text" as const),
      example: name === "valor" ? 1 : "x",
    }));
    const body = `return { titulo: [${names.join(", ")}].join('|') };`;
    const { automation, createPaint, noticeTexts } = await setUp(
      makeFlow(
        [
          makeMilestoneTrigger("in", "created", room.id),
          makeNode("js", "node", {
            inputs,
            body,
            outputs: [{ name: "titulo", kind: "text" }],
            sampleOutput: { titulo: "x" },
          }),
          makeNotice("out"),
        ],
        [makeEdge("in", "js"), makeEdge("js", "out")],
      ),
    );
    await createPaint();

    await automation.catchUp();

    expect(await noticeTexts()).toEqual([
      "Comprar tinta|240.5|despesa|2026-12-22|média|Reforma do quarto",
    ]);
  });

  it("cria uma tarefa que não dispara outro fluxo, solta se o milestone não existe mais", async () => {
    const { automation, taskRepository, createPaint, firstRun } = await setUp(
      makeFlow(
        [
          makeMilestoneTrigger("in", "created", room.id),
          makeNode("out", "milestone-action", {
            milestoneId: "nada",
            title: { from: "fixed", value: "Conferir a nota" },
            amount: { from: "field", name: "valor" },
          }),
        ],
        [makeEdge("in", "out")],
      ),
    );
    await createPaint();

    await automation.catchUp();
    await automation.answer("approve", [`${(await firstRun())?.id}/out`]);
    await automation.catchUp();

    const [, created, ...others] = await taskRepository.list();
    expect(created).toMatchObject({
      title: "Conferir a nota",
      milestoneId: null,
      money: paint.money,
    });
    expect(others).toEqual([]);
  });

  it("muda o prazo só depois do ok, quando o bloco pede", async () => {
    const { automation, taskRepository, createPaint, firstRun } = await setUp(askingFlow);
    await createPaint();

    await automation.catchUp();
    expect((await taskRepository.findById(paintId))?.dueDate).toBe("2026-12-22");
    await automation.answer("approve", [`${(await firstRun())?.id}/out`]);

    expect((await taskRepository.findById(paintId))?.dueDate).toBe("2026-12-23");
  });

  it("falha sem derrubar o motor quando a tarefa foi excluída durante a espera do ok", async () => {
    const { automation, taskService, createPaint, firstRun } = await setUp(askingFlow);
    await createPaint();
    await automation.catchUp();
    await taskService.remove(paintId);

    await automation.answer("approve", [`${(await firstRun())?.id}/out`]);

    expect((await firstRun())?.status).toBe("failed");
  });

  it("conclui a tarefa depois do ok", async () => {
    const flow = makeFlow(
      [
        makeMilestoneTrigger("in", "created", room.id),
        makeNode("out", "task-action", { operation: "complete" }, true),
      ],
      [makeEdge("in", "out")],
    );
    const { automation, taskRepository, createPaint, firstRun } = await setUp(flow);
    await createPaint();
    await automation.catchUp();

    await automation.answer("approve", [`${(await firstRun())?.id}/out`]);

    expect((await taskRepository.findById(paintId))?.status).toBe("closed");
  });

  it("muda o valor da tarefa e mantém que é despesa", async () => {
    const flow = makeFlow(
      [
        makeMilestoneTrigger("in", "created", room.id),
        makeNode("out", "task-action", {
          operation: "change-amount",
          value: { from: "fixed", value: 99.9 },
        }),
      ],
      [makeEdge("in", "out")],
    );
    const { automation, taskRepository, createPaint, firstRun } = await setUp(flow);
    await createPaint();
    await automation.catchUp();

    await automation.answer("approve", [`${(await firstRun())?.id}/out`]);

    expect((await taskRepository.findById(paintId))?.money).toEqual({
      ...paint.money,
      amountInCents: 9990,
    });
  });

  it("avisa que o prazo da tarefa escolhida está chegando", async () => {
    const flow = makeFlow(
      [
        makeNode("in", "task-trigger", { taskId: paintId, event: "due-soon", daysBefore: 0 }),
        makeNotice("out"),
      ],
      [makeEdge("in", "out")],
    );
    const { automation, createPaint, noticeTexts, clock } = await setUp(flow);
    await createPaint();
    clock.moveTo("2026-12-22");

    await automation.catchUp();
    await automation.catchUp();

    expect(await noticeTexts()).toEqual(["Comprar tinta"]);
  });

  it.each([
    ["reopened", { status: "open" }],
    ["due-changed", { dueDate: "2026-12-30" }],
    ["amount-changed", { money: { amountInCents: 100, direction: "expense", envelopeId: null } }],
  ] as const)("dispara o Trigger de Tarefa pelo que o log registra: %s", async (event, change) => {
    const { automation, taskService, createPaint, noticeTexts } = await setUp(
      makeFlow(
        [
          makeNode("in", "task-trigger", { taskId: paintId, event, daysBefore: 0 }),
          makeNotice("out"),
        ],
        [makeEdge("in", "out")],
      ),
    );
    await createPaint();
    if ("status" in change) {
      await taskService.changeStatus(paintId, "closed");
      await taskService.changeStatus(paintId, change.status);
    } else {
      await taskService.edit(paintId, change);
    }

    await automation.catchUp();

    expect(await noticeTexts()).toEqual(["Comprar tinta"]);
  });

  it("recusa a resposta para um passo que não existe", async () => {
    const { automation } = await setUp();
    await expect(automation.answer("approve", ["nada"])).rejects.toThrow("step-not-found");
  });
});
