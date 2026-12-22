import type { Flow } from "trama-engine";
import { makeEdge, makeFlow, makeNode } from "trama-engine/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { savedRuns, seedFlows } from "@/tests/flows";
import { freezeDay } from "@/tests/freeze-day";
import { testNotifier } from "@/tests/notifier";
import { expenseOf, makeMilestone, savedTasks, seedMilestones } from "@/tests/records";
import { AutomationService } from "./automation.service";
import { TaskService } from "./task.service";

beforeEach(async () => {
  freezeDay("2026-12-22");
  await seedMilestones([makeMilestone({ id: "room", title: "Reforma do quarto" })]);
});

const paintRequest = {
  id: "paint",
  title: "Comprar tinta",
  milestoneId: "room",
  dueDate: "2026-12-22",
  money: expenseOf(24050),
};

/** Tarefa fechada → aviso com o título. */
const noticeFlow = (fields: Partial<Flow> = {}) =>
  makeFlow([makeNode("in", "task-closed"), makeNode("out", "notify")], [makeEdge("in", "out")], {
    ...fields,
  });

describe("AutomationService", () => {
  it("roda o fluxo quando a pessoa fecha a tarefa, e uma vez só", async () => {
    await seedFlows(noticeFlow());
    const automation = new AutomationService();
    const tasks = new TaskService();
    await tasks.createTask(paintRequest);
    await tasks.closeTask("paint");

    expect(await automation.catchUp()).toBe(true);
    expect(await automation.catchUp()).toBe(false);

    expect(testNotifier.sent.map((notice) => notice.text)).toEqual(["Comprar tinta"]);
  });

  it("não roda um fluxo desligado", async () => {
    await seedFlows(noticeFlow({ activeSince: null }));
    await new TaskService().createTask({ ...paintRequest, closedDate: "2026-12-22" });

    await new AutomationService().catchUp();

    expect(testNotifier.sent).toEqual([]);
  });

  it("entrega ao script os dados da tarefa, com o valor em reais e o nome do milestone", async () => {
    const body =
      "return { titulo: [titulo, valor, tipo, prazo, prioridade, milestone].join('|') };";
    await seedFlows(
      makeFlow(
        [
          makeNode("in", "task-created"),
          makeNode("js", "script", { body, sampleOutput: { titulo: "x" } }),
          makeNode("out", "notify"),
        ],
        [makeEdge("in", "js"), makeEdge("js", "out")],
      ),
    );
    await new TaskService().createTask(paintRequest);

    await new AutomationService().catchUp();

    expect(testNotifier.sent[0]?.text).toBe(
      "Comprar tinta|240.5|despesa|2026-12-22|média|Reforma do quarto",
    );
  });

  it("cria uma tarefa que não dispara outro fluxo", async () => {
    await seedFlows(
      makeFlow(
        [
          makeNode("in", "task-created"),
          makeNode("out", "create-task", {
            title: "Conferir a nota",
            hasReceivedMoney: true,
            isBornClosed: true,
          }),
        ],
        [makeEdge("in", "out")],
      ),
    );
    const automation = new AutomationService();
    await new TaskService().createTask(paintRequest);

    await automation.catchUp();
    await automation.catchUp();

    const [, created, ...others] = await savedTasks();
    expect(created).toMatchObject({
      title: "Conferir a nota",
      status: "closed",
      closedDate: "2026-12-22",
      money: expenseOf(24050),
    });
    expect(others).toEqual([]);
  });

  it("cria solta a tarefa de um milestone que não existe mais", async () => {
    await seedFlows(
      makeFlow(
        [makeNode("in", "task-created"), makeNode("out", "create-task", { milestoneId: "nada" })],
        [makeEdge("in", "out")],
      ),
    );
    await new TaskService().createTask(paintRequest);

    await new AutomationService().catchUp();

    expect((await savedTasks())[1]?.milestoneId).toBeNull();
  });

  it("muda o prazo só depois do ok, quando o bloco pede", async () => {
    await seedFlows(
      makeFlow(
        [makeNode("in", "task-created"), makeNode("out", "change-due-date", {}, true)],
        [makeEdge("in", "out")],
      ),
    );
    const automation = new AutomationService();
    await new TaskService().createTask(paintRequest);

    await automation.catchUp();
    expect((await savedTasks())[0]?.dueDate).toBe("2026-12-22");
    const [run] = await savedRuns();
    await automation.approve(`${run?.id}/out`);

    expect((await savedTasks())[0]?.dueDate).toBe("2026-12-23");
  });

  it("falha sem derrubar o motor quando a tarefa foi excluída durante a espera do ok", async () => {
    await seedFlows(
      makeFlow(
        [makeNode("in", "task-created"), makeNode("out", "change-due-date", {}, true)],
        [makeEdge("in", "out")],
      ),
    );
    const automation = new AutomationService();
    const tasks = new TaskService();
    await tasks.createTask(paintRequest);
    await automation.catchUp();
    await tasks.removeTask("paint");
    const [run] = await savedRuns();

    await automation.approve(`${run?.id}/out`);

    expect((await savedRuns())[0]?.status).toBe("failed");
  });

  it("recusa o ok para um passo que não existe", async () => {
    await expect(new AutomationService().approve("nada")).rejects.toThrow("step-not-found");
  });

  it("não reage ao que aconteceu enquanto nenhum fluxo estava ligado", async () => {
    const automation = new AutomationService();
    await new TaskService().createTask({ ...paintRequest, closedDate: "2026-12-22" });
    await automation.catchUp();
    await seedFlows(noticeFlow());

    await automation.catchUp();

    expect(testNotifier.sent).toEqual([]);
  });
});
