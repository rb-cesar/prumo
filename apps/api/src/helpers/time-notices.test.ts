import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import { describe, expect, it } from "vitest";
import { timeNoticesOf } from "./time-notices.ts";

const task = (id: string, dueDate: string, dueTime: string, status = "open") =>
  ({ id, title: id, status, dueDate, dueTime }) as ListedTask;

describe("timeNoticesOf", () => {
  it("avisa a hora que chegou, no fuso da pessoa, e diz quando é a próxima", () => {
    const { items, next } = timeNoticesOf(
      [
        task("a", "2026-12-30", "09:00"),
        task("b", "2026-12-31", "06:00"),
        task("c", "2026-12-30", "11:00"),
        task("d", "2026-12-30", "08:00", "closed"),
        task("e", "2026-12-29", "09:00"),
      ],
      new Date("2026-12-30T13:00:00Z"),
      "America/Sao_Paulo",
    );

    expect(items.map(({ taskId }) => taskId)).toEqual(["a"]);
    expect(next?.toISOString()).toBe("2026-12-30T14:00:00.000Z");
  });
});
