import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import { describe, expect, it } from "vitest";
import { timeNoticesOf } from "./time-notices";

const task = (id: string, dueTime: string) =>
  ({ id, title: id, status: "open", dueDate: "2026-12-30", dueTime }) as ListedTask;

describe("timeNoticesOf", () => {
  it("avisa a hora que chegou e diz quanto falta para a próxima", () => {
    const { items, nextInMs } = timeNoticesOf(
      [task("a", "09:00"), task("b", "11:00")],
      new Date("2026-12-30T10:00:00"),
    );

    expect(items.map(({ taskId }) => taskId)).toEqual(["a"]);
    expect(nextInMs).toBe(3_600_000);
  });
});
