import { DEFAULT_ROUTINE_WINDOW } from "@prumo/shared/schemas/routine.schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import { PostgresCalendarLinkRepository } from "./calendar-link.repository.ts";
import { PostgresRoutineRepository } from "./routine.repository.ts";

let test: TestDatabase;

beforeAll(async () => {
  test = await createTestDatabase();
});
afterAll(() => test.drop());

describe("PostgresRoutineRepository", () => {
  it("nasce das 7h às 22h e guarda o que a rodada achou", async () => {
    const repository = new PostgresRoutineRepository(test.database);
    const report = {
      ranAt: "2026-12-30T10:00:00.000Z",
      emails: null,
      changedTaskIds: [],
      dueTaskIds: ["1"],
      failed: [],
    };

    expect(await repository.find()).toMatchObject(DEFAULT_ROUTINE_WINDOW);
    await repository.save({
      from: "08:00",
      to: "20:00",
      ranAt: new Date(report.ranAt),
      checked: { tasks: report.ranAt },
      report,
    });

    expect(await repository.find()).toEqual({
      from: "08:00",
      to: "20:00",
      ranAt: new Date(report.ranAt),
      checked: { tasks: report.ranAt },
      report,
    });
  });
});

describe("eventos das tarefas", () => {
  it("o vínculo de tarefa continua marcado depois de uma mudança, e sai quando se pede", async () => {
    const links = new PostgresCalendarLinkRepository(test.database);
    const [task] = await test.database<{ id: string }[]>`
      INSERT INTO tasks (id, title, status, priority)
      VALUES (${crypto.randomUUID()}, 'Dentista', 'open', 'medium') RETURNING id
    `;
    const link = { eventId: "e1", taskId: task?.id ?? "", writtenVersion: "v1" };

    await links.save({ ...link, mirrorCalendarId: "primary" });
    await links.save({ ...link, writtenVersion: "v2" });

    expect(await links.listMirrored()).toEqual([
      { ...link, writtenVersion: "v2", mirrorCalendarId: "primary" },
    ]);
    await links.remove("e1");
    expect(await links.listMirrored()).toEqual([]);
  });
});
