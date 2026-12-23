import { describe, expect, it } from "vitest";
import { SerialQueue } from "./serial-queue.ts";

describe("SerialQueue", () => {
  it("só começa um trabalho quando o anterior termina", async () => {
    const queue = new SerialQueue();
    const moments: string[] = [];
    const work = (name: string) => async () => {
      moments.push(`${name} começa`);
      await Promise.resolve();
      moments.push(`${name} termina`);
    };

    await Promise.all([queue.add(work("a")), queue.add(work("b"))]);

    expect(moments).toEqual(["a começa", "a termina", "b começa", "b termina"]);
  });

  it("continua depois de um trabalho que falha", async () => {
    const queue = new SerialQueue();

    await expect(queue.add(() => Promise.reject(new Error("quebrou")))).rejects.toThrow("quebrou");

    expect(await queue.add(async () => "seguiu")).toBe("seguiu");
  });
});
