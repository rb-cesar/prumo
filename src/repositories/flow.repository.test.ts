import { makeEdge, makeFlow, makeNode } from "trama-engine/testing";
import { describe, expect, it } from "vitest";
import { FixedClock } from "@/tests/fixed-clock";
import { TestDatabase } from "@/tests/test-database";
import { SqliteFlowRepository } from "./flow.repository";
import { SqliteFlowCursorRepository } from "./flow-cursor.repository";

const createRepository = async () =>
  new SqliteFlowRepository(await TestDatabase.create(), new FixedClock("2026-12-22"));

const diagram = [
  [makeNode("in", "task-closed"), makeNode("out", "notify")],
  [makeEdge("in", "out")],
] as const;
const notice = makeFlow([...diagram[0]], [...diagram[1]], { id: "notice" });

describe("SqliteFlowRepository", () => {
  it("grava, regrava sem duplicar e devolve igual", async () => {
    const flows = await createRepository();
    await flows.save(notice);

    await flows.save({ ...notice, name: "Avisar ao fechar" });

    expect(await flows.list()).toEqual([{ ...notice, name: "Avisar ao fechar" }]);
    expect(await flows.find("notice")).toMatchObject({ name: "Avisar ao fechar" });
  });

  it("entrega ao motor só os ligados", async () => {
    const flows = await createRepository();
    await flows.save(notice);
    await flows.save({ ...notice, id: "off", activeSince: null });

    expect((await flows.listActive()).map((flow) => flow.id)).toEqual(["notice"]);
  });

  it("o apagado some das leituras", async () => {
    const flows = await createRepository();
    await flows.save(notice);

    await flows.remove("notice");

    expect(await flows.list()).toEqual([]);
    expect(await flows.find("notice")).toBeNull();
  });
});

describe("SqliteFlowCursorRepository", () => {
  it("começa do zero e lembra até onde o motor leu", async () => {
    const cursor = new SqliteFlowCursorRepository(await TestDatabase.create());
    expect(await cursor.get()).toBe(0);

    await cursor.save(7);

    expect(await cursor.get()).toBe(7);
  });
});
