import { describe, expect, it } from "vitest";
import { ActionGroup } from "./action-group";

type TestActions = {
  double: { parameters: { value: number }; output: number; reason: "negative-value" };
  greet: { parameters: { name: string }; output: string; reason: never };
};

function createTestActions() {
  const actions = new ActionGroup<TestActions>();
  actions.register("double", async ({ value }) =>
    value < 0 ? { ok: false, reason: "negative-value" } : { ok: true, output: value * 2 },
  );
  return actions;
}

describe("ActionGroup", () => {
  it("run chama o executor cadastrado com esse nome, com os parâmetros", async () => {
    expect(await createTestActions().run("double", { value: 21 })).toEqual({
      ok: true,
      output: 42,
    });
  });

  it("devolve a recusa como resultado, com o motivo", async () => {
    expect(await createTestActions().run("double", { value: -1 })).toEqual({
      ok: false,
      reason: "negative-value",
    });
  });

  it("has diz se a action tem executor", () => {
    const actions = createTestActions();

    expect([actions.has("double"), actions.has("greet")]).toEqual([true, false]);
  });

  it("cadastrar o mesmo nome duas vezes é erro", () => {
    const actions = createTestActions();

    expect(() => actions.register("double", async () => ({ ok: true, output: 0 }))).toThrow(
      "Action já cadastrada: double",
    );
  });

  it("chamar uma action sem executor é erro, e não um resultado", async () => {
    await expect(createTestActions().run("greet", { name: "Ana" })).rejects.toThrow(
      "Action sem executor: greet",
    );
  });

  it("deixa passar o erro inesperado do executor", async () => {
    const actions = new ActionGroup<TestActions>();
    actions.register("double", async () => {
      throw new Error("banco indisponível");
    });

    await expect(actions.run("double", { value: 1 })).rejects.toThrow("banco indisponível");
  });

  it("cada instância tem o seu próprio cadastro", () => {
    createTestActions();

    expect(new ActionGroup<TestActions>().has("double")).toBe(false);
  });

  it("não compila com action fora do grupo nem com parâmetro errado", () => {
    const actions = createTestActions();
    const neverRuns = () => {
      // @ts-expect-error action fora do grupo
      void actions.run("deleteEverything", {});
      // @ts-expect-error parâmetro de outra action
      void actions.run("double", { name: "Ana" });
    };

    expect(neverRuns).toBeTypeOf("function");
  });
});
