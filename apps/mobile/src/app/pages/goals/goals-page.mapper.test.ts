import { describe, expect, it } from "vitest";
import { dentist, goalListOf, trip } from "@/tests/goals";
import { goalsPageMapper } from "./goals-page.mapper";

const list = goalListOf([dentist, trip]);
const titlesOf = (view: ReturnType<typeof goalsPageMapper.toView>) =>
  view.cards.map((card) => card.title);

describe("goalsPageMapper", () => {
  it("sem escolha, abre na aba que a API indicou", () => {
    expect(goalsPageMapper.toView(list, null).horizon).toBe("short");
    expect(goalsPageMapper.toView({ ...list, initialHorizon: "long" }, null).horizon).toBe("long");
  });

  it("mostra só as metas da aba escolhida, na ordem que a API mandou", () => {
    const later = { ...dentist, id: "c", title: "Depois" };
    expect(titlesOf(goalsPageMapper.toView(goalListOf([dentist, trip, later]), "short"))).toEqual([
      "Dentista",
      "Depois",
    ]);
    expect(titlesOf(goalsPageMapper.toView(list, "long"))).toEqual(["Viagem de julho"]);
  });
});
