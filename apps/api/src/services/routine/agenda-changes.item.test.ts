import { describe, expect, it, vi } from "vitest";
import type { GoogleEvent } from "../../infra/google/google-calendar-api.ts";
import { InMemoryCalendarLinkRepository } from "../../repositories/calendar-link.repository.ts";
import type { CalendarService } from "../calendar.service.ts";
import type { TaskService } from "../task.service.ts";
import { AgendaChangesItem } from "./agenda-changes.item.ts";

async function setup(event: GoogleEvent) {
  const links = new InMemoryCalendarLinkRepository();
  await links.save({
    eventId: "e1",
    taskId: "t1",
    writtenVersion: "v1",
    mirrorCalendarId: "primary",
  });
  const edit = vi.fn();
  const item = new AgendaChangesItem(
    { taskEventChanges: async () => [event] } as unknown as CalendarService,
    links,
    { edit } as unknown as TaskService,
    "America/Sao_Paulo",
  );
  return { item, links, edit };
}

const moved = { id: "e1", updated: "v2", summary: "Dentista", start: { date: "2027-01-08" } };

describe("AgendaChangesItem", () => {
  it("leva para a tarefa o que mudou na agenda, uma vez só", async () => {
    const { item, edit } = await setup(moved);

    expect(await item.run(null)).toEqual({ changedTaskIds: ["t1"] });
    expect(await item.run(null)).toEqual({ changedTaskIds: [] });
    expect(edit).toHaveBeenCalledExactlyOnceWith(
      "t1",
      { title: "Dentista", dueDate: "2027-01-08", dueTime: null },
      "calendar",
    );
  });

  it("não traz de volta o que o próprio app escreveu", async () => {
    const { item, edit } = await setup({ ...moved, updated: "v1" });

    await item.run(null);

    expect(edit).not.toHaveBeenCalled();
  });

  it("evento apagado na agenda só solta a tarefa", async () => {
    const { item, links, edit } = await setup({ id: "e1", status: "cancelled" });

    await item.run(null);

    expect(await links.listMirrored()).toEqual([]);
    expect(edit).not.toHaveBeenCalled();
  });
});
