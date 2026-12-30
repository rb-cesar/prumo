import { describe, expect, it } from "vitest";
import { InMemoryCalendarLinkRepository } from "../repositories/calendar-link.repository.ts";
import {
  InMemoryGoogleConnectionRepository,
  NO_CONNECTION,
} from "../repositories/google-connection.repository.ts";
import { FakeGoogleCalendar } from "../tests/fake-google-calendar.ts";
import { FixedClock } from "../tests/fixed-clock.ts";
import { task } from "../tests/tasks.ts";
import { CalendarService } from "./calendar.service.ts";
import { CalendarConnectionService } from "./calendar-connection.service.ts";
import { TaskAgendaService } from "./task-agenda.service.ts";

async function setup() {
  const clock = new FixedClock("2026-12-30");
  const connectionRepository = new InMemoryGoogleConnectionRepository();
  await connectionRepository.save({ ...NO_CONNECTION, refreshToken: "acesso" });
  const google = new FakeGoogleCalendar();
  const linkRepository = new InMemoryCalendarLinkRepository();
  const calendar = new CalendarService({
    connectionService: new CalendarConnectionService(connectionRepository, google, clock),
    connectionRepository,
    linkRepository,
    clock,
  });
  return { google, linkRepository, agenda: new TaskAgendaService(calendar, linkRepository, clock) };
}

describe("TaskAgendaService", () => {
  const dentist = task({ title: "Dentista", dueDate: "2027-01-05", dueTime: "14:00" });

  it("cria o evento quando se pede, muda junto com a tarefa e tira quando se desmarca", async () => {
    const { agenda, linkRepository } = await setup();

    await agenda.sync(dentist, true);
    const [created] = await linkRepository.listMirrored();
    await agenda.sync({ ...dentist, title: "Dentista novo" }, undefined);

    expect(await linkRepository.listMirrored()).toHaveLength(1);
    expect((await linkRepository.listMirrored())[0]?.eventId).toBe(created?.eventId);
    expect(await agenda.taskIds()).toEqual(new Set([dentist.id]));

    await agenda.sync(dentist, false);
    expect(await linkRepository.listMirrored()).toEqual([]);
  });

  it("não cria evento para quem não pediu", async () => {
    const { agenda, linkRepository } = await setup();

    await agenda.sync(dentist, undefined);

    expect(await linkRepository.listMirrored()).toEqual([]);
  });
});
