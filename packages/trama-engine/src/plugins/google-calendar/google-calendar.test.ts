import { describe, expect, it } from "vitest";
import type { FlowSignal } from "../../events/signal.ts";
import { eventChangedBlock } from "./event-changed.block.ts";
import { eventStartingBlock } from "./event-starting.block.ts";

const activeSince = new Date("2026-12-23T10:00:00Z");

const changed = (taskId: string | null, changedAt = "2026-12-23T11:00:00Z"): FlowSignal => ({
  kind: "calendar",
  change: "changed",
  key: "a",
  changedAt: new Date(changedAt),
  event: { taskId, data: {} },
});

const upcoming = (now: string): FlowSignal => ({
  kind: "calendar-upcoming",
  now: new Date(now),
  startsAt: new Date("2026-12-23T12:00:00Z"),
  key: "a",
  event: { taskId: null, data: {} },
});

describe("blocos da agenda", () => {
  it("só começa com evento ligado a uma tarefa, a não ser que se peça qualquer um", () => {
    expect(eventChangedBlock.start(changed(null), { which: "linked" }, activeSince)).toBeNull();
    expect(eventChangedBlock.start(changed(null), { which: "any" }, activeSince)).not.toBeNull();
    expect(eventChangedBlock.start(changed("t"), { which: "linked" }, activeSince)?.taskId).toBe(
      "t",
    );
  });

  it("ignora o que mudou antes de o fluxo ser ligado", () => {
    const before = changed("t", "2026-12-23T09:00:00Z");

    expect(eventChangedBlock.start(before, { which: "any" }, activeSince)).toBeNull();
  });

  it("começa dentro da antecedência pedida, e não depois do início", () => {
    const start = (now: string) =>
      eventStartingBlock.start(upcoming(now), { minutesBefore: 30 }, activeSince);

    expect(start("2026-12-23T11:29:00Z")).toBeNull();
    expect(start("2026-12-23T11:30:00Z")).not.toBeNull();
    expect(start("2026-12-23T12:00:00Z")).toBeNull();
  });
});
