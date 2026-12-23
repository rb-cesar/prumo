import { createTaskRequestSchema } from "@prumo/shared/schemas/task.schema";
import type { Flow } from "trama-engine";
import { makeEdge, makeFlow, makeNode } from "trama-engine/testing";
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
    [makeNode("in", "task-closed"), makeNode("out", "notify")],
    [makeEdge("in", "out")],
    fields,
  );

/** Tarefa criada → muda o prazo, com ok. */
const askingFlow = makeFlow(
  [makeNode("in", "task-created"), makeNode("out", "change-due-date", {}, true)],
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

  it("entrega ao script os dados da tarefa, com o valor em reais e o nome do milestone", async () => {
    const body =
      "return { titulo: [titulo, valor, tipo, prazo, prioridade, milestone].join('|') };";
    const { automation, createPaint, noticeTexts } = await setUp(
      makeFlow(
        [
          makeNode("in", "task-created"),
          makeNode("js", "script", { body, sampleOutput: { titulo: "x" } }),
          makeNode("out", "notify"),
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
    const { automation, taskRepository, createPaint } = await setUp(
      makeFlow(
        [
          makeNode("in", "task-created"),
          makeNode("out", "create-task", {
            title: "Conferir a nota",
            milestoneId: "nada",
            hasReceivedMoney: true,
            isBornClosed: true,
          }),
        ],
        [makeEdge("in", "out")],
      ),
    );
    await createPaint();

    await automation.catchUp();
    await automation.catchUp();

    const [, created, ...others] = await taskRepository.list();
    expect(created).toMatchObject({
      title: "Conferir a nota",
      milestoneId: null,
      closedDate: "2026-12-22",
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

  it("recusa a resposta para um passo que não existe", async () => {
    const { automation } = await setUp();
    await expect(automation.answer("approve", ["nada"])).rejects.toThrow("step-not-found");
  });
});
