import { describe, expect, it } from "vitest";
import { FixedClock } from "../infra/fixed-clock";
import { InMemoryCycleReviewRepository } from "../repositories/cycle-review.repository";
import { parseWith } from "../schemas/_schema.base";
import { cycleReviewSchema } from "../schemas/cycle-review.schema";
import { CycleService } from "./cycle.service";
import { CycleReviewService } from "./cycle-review.service";

/** Uma sexta-feira; o ciclo dela começa no domingo, dia 22. */
const today = "2026-11-27";

const answers = {
  worked: "Planejei na segunda",
  hindered: "Gastei demais no fim de semana",
  changeNext: "Planejar no máximo 7 tarefas",
};

const stored = { ...answers, cycleStart: "2026-11-22", savedOn: today };

function setUp() {
  const reviews = new InMemoryCycleReviewRepository();
  const service = new CycleReviewService(reviews, new FixedClock(today));
  return { service, reviews };
}

describe("CycleReviewService.save (BR-H06)", () => {
  it("guarda as três respostas sem os espaços das pontas", async () => {
    const { service, reviews } = setUp();

    await service.save({ ...answers, worked: "  Planejei na segunda  " });

    expect(await reviews.list()).toEqual([stored]);
  });

  it("aceita uma resposta só e grava as outras como traço", async () => {
    const { service } = setUp();

    const review = await service.save({ ...answers, hindered: "", changeNext: "   " });

    expect([review.worked, review.hindered, review.changeNext]).toEqual([
      "Planejei na segunda",
      "—",
      "—",
    ]);
  });

  it("recusa a revisão sem nenhuma resposta", async () => {
    const { service, reviews } = setUp();

    await expect(service.save({ worked: "", hindered: " ", changeNext: "" })).rejects.toMatchObject(
      { reason: "review-needs-an-answer" },
    );
    expect(await reviews.list()).toEqual([]);
  });

  it("recusa um ciclo que não começa no domingo", () => {
    const build = () => parseWith(cycleReviewSchema, { ...stored, cycleStart: "2026-11-23" });

    expect(build).toThrow("cycle-must-start-on-sunday");
  });

  it("recusa um dia de gravação que não é uma data", () => {
    const build = () => parseWith(cycleReviewSchema, { ...stored, savedOn: "ontem" });

    expect(build).toThrow("invalid-date");
  });

  it("entrega o ciclo revisado", async () => {
    const { service } = setUp();

    const review = await service.save(answers);

    expect(new CycleService().startingOn(review.cycleStart).label).toBe("22 a 28 nov");
  });
});
