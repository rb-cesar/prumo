import { createTaskRequestSchema } from "@prumo/shared/schemas/task.schema";
import type { Flow } from "trama-engine";
import { makeEdge, makeFlow, makeNode } from "trama-engine/testing";
import { describe, expect, it } from "vitest";
import { createTestAutomation } from "../tests/automation.ts";
import { FakeGoogleCalendar } from "../tests/fake-google-calendar.ts";

const taskId = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";

/** Evento criado → tarefa com o prazo do evento. */
const eventToTask = makeFlow(
  [makeNode("in", "event-created"), makeNode("out", "create-task", { hasReceivedDueDate: true })],
  [makeEdge("in", "out")],
  { id: "a" },
);

/** Evento remarcado → muda o prazo da tarefa ligada. */
const moveTask = makeFlow(
  [makeNode("in", "event-changed"), makeNode("out", "change-due-date", { change: "received" })],
  [makeEdge("in", "out")],
  { id: "b" },
);

/** Tarefa criada → evento. */
const taskToEvent = makeFlow(
  [makeNode("in", "task-created"), makeNode("out", "create-event")],
  [makeEdge("in", "out")],
  { id: "c" },
);

async function setUp(...flows: Flow[]) {
  const google = new FakeGoogleCalendar();
  const test = createTestAutomation(google);
  for (const flow of flows) await test.flowRepository.add(flow);
  const connection = await test.connectionRepository.find();
  await test.connectionRepository.save({ ...connection, refreshToken: "acesso" });
  // A primeira leitura só marca o ponto de partida.
  await test.automation.catchUp();
  return { ...test, google, tasks: () => test.taskRepository.list() };
}

describe("Agenda nos fluxos", () => {
  it("cria a tarefa do evento novo e muda o prazo quando ele é remarcado", async () => {
    const { automation, google, tasks, clock } = await setUp(eventToTask, moveTask);

    google.personAdds("e1", "Reunião", "2026-12-23T14:00:00-03:00");
    await automation.catchUp();
    await automation.catchUp();

    expect((await tasks()).map(({ title, dueDate }) => [title, dueDate])).toEqual([
      ["Reunião", "2026-12-23"],
    ]);

    // Na leitura seguinte o evento já não é novo: foi criado antes da anterior.
    clock.moveTo("2027-01-02");
    await automation.catchUp();
    google.personMoves("e1", "2026-12-28T14:00:00-03:00");
    await automation.catchUp();

    expect((await tasks())[0]?.dueDate).toBe("2026-12-28");
  });

  it("marca o evento da tarefa, e ele não volta como novidade", async () => {
    const { automation, google, taskService, tasks } = await setUp(taskToEvent, eventToTask);

    await taskService.create(
      createTaskRequestSchema.parse({ id: taskId, title: "Pintar", dueDate: "2026-12-23" }),
    );
    await automation.catchUp();
    await automation.catchUp();

    expect([...google.events.values()].map(({ summary, start }) => [summary, start])).toEqual([
      ["Pintar", { date: "2026-12-23" }],
    ]);
    expect(await tasks()).toHaveLength(1);
  });

  it("pede para conectar de novo quando o Google recusa o acesso", async () => {
    const { automation, google, connectionRepository } = await setUp(eventToTask);

    google.isRevoked = true;
    await automation.catchUp();

    expect((await connectionRepository.find()).needsReconnect).toBe(true);
  });
});
