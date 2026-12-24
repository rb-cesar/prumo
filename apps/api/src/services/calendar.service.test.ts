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
import { FakeGoogleCalendar } from "../tests/fake-google-calendar.ts";
import { milestone } from "../tests/tasks.ts";

const taskId = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
const personal = { id: "pessoal", name: "Pessoal" };
const room = milestone({ title: "Reforma do quarto" });
const fromField = (name: string) => ({ from: "field" as const, name });

const onEvent = (event: "created" | "changed") =>
  makeNode("in", "calendar-trigger", { event, calendar: personal });

/** Evento criado → aviso com o título. */
const eventToNotice = makeFlow([onEvent("created"), makeNotice("out")], [makeEdge("in", "out")], {
  id: "a",
});

/** Evento remarcado → muda o título do mesmo evento. */
const renameMoved = makeFlow(
  [
    onEvent("changed"),
    makeNode("out", "calendar-action", {
      operation: "change",
      event: fromField("evento"),
      title: { from: "fixed", value: "Remarcado" },
    }),
  ],
  [makeEdge("in", "out")],
  { id: "b" },
);

/** Tarefa criada → evento de dia inteiro na agenda Pessoal. */
const taskToEvent = makeFlow(
  [
    makeMilestoneTrigger("in", "created", room.id),
    makeNode("out", "calendar-action", {
      operation: "create",
      calendar: personal,
      title: fromField("titulo"),
      day: fromField("prazo"),
      isAllDay: true,
    }),
  ],
  [makeEdge("in", "out")],
  { id: "c" },
);

async function setUp(...flows: Flow[]) {
  const google = new FakeGoogleCalendar();
  const test = createTestAutomation(google);
  await test.milestoneRepository.add(room, []);
  for (const flow of flows) await test.flowRepository.add(flow);
  const connection = await test.connectionRepository.find();
  await test.connectionRepository.save({ ...connection, refreshToken: "acesso" });
  // A primeira leitura só marca o ponto de partida.
  await test.automation.catchUp();
  const noticeTexts = async () =>
    (await test.flowNoticeRepository.listUndelivered()).map((notice) => notice.text);
  return { ...test, google, noticeTexts };
}

describe("Agenda nos fluxos", () => {
  it("avisa do evento novo uma vez só, e só da agenda escolhida", async () => {
    const { automation, google, noticeTexts } = await setUp(eventToNotice);

    google.personAdds("e1", "Reunião", "2027-01-02T14:00:00-03:00");
    google.personAdds("e2", "Outra agenda", "2027-01-02T15:00:00-03:00", "trabalho");
    await automation.catchUp();
    await automation.catchUp();

    expect(await noticeTexts()).toEqual(["Reunião"]);
  });

  it("muda o evento que começou o fluxo, e a própria mudança não volta", async () => {
    const { automation, google, clock, flowRunRepository } = await setUp(renameMoved);
    google.personAdds("e1", "Reunião", "2027-01-02T14:00:00-03:00");
    await automation.catchUp();
    // Depois disto o evento já não é novo.
    clock.moveTo("2027-01-02");
    await automation.catchUp();

    google.personMoves("e1", "2027-01-05T14:00:00-03:00");
    await automation.catchUp();
    await automation.catchUp();

    expect(google.events.get("e1")?.summary).toBe("Remarcado");
    expect(await flowRunRepository.listRecent(10)).toHaveLength(1);
  });

  it("cria o evento da tarefa na agenda escolhida", async () => {
    const { automation, google, taskService } = await setUp(taskToEvent);

    await taskService.create(
      createTaskRequestSchema.parse({
        id: taskId,
        title: "Pintar",
        milestoneId: room.id,
        dueDate: "2027-01-02",
      }),
    );
    await automation.catchUp();
    await automation.catchUp();

    expect([...google.events.values()]).toMatchObject([
      { calendarId: "pessoal", summary: "Pintar", start: { date: "2027-01-02" } },
    ]);
  });

  it("não pergunta nada ao Google sem fluxo ligado com a Agenda", async () => {
    const { automation, google } = await setUp();

    await automation.catchUp();

    expect(google.listCount).toBe(0);
  });

  it("pede para conectar de novo quando o Google recusa o acesso", async () => {
    const { automation, google, connectionRepository } = await setUp(eventToNotice);

    google.isRevoked = true;
    await automation.catchUp();

    expect((await connectionRepository.find()).needsReconnect).toBe(true);
  });
});
