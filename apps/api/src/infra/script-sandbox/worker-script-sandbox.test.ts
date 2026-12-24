import type { FlowData } from "trama-engine";
import { describe, expect, it } from "vitest";
import { WorkerScriptSandbox } from "./worker-script-sandbox.ts";

const sandbox = new WorkerScriptSandbox();

const run = (body: string, input: FlowData = { titulo: "Tinta", valor: 240 }) =>
  sandbox.run({ argumentNames: Object.keys(input), body, input });

const errorOf = async (body: string) => {
  const outcome = await run(body);
  return outcome.ok ? null : outcome.detail;
};

describe("WorkerScriptSandbox", () => {
  it("entrega à função os dados pelos nomes e devolve o que ela retorna", async () => {
    const outcome = await run("return { titulo, valor: valor * 2 };");

    expect(outcome).toEqual({ ok: true, output: { titulo: "Tinta", valor: 480 } });
  });

  it("entrega null no lugar do dado que não veio", async () => {
    const outcome = await sandbox.run({
      argumentNames: ["prazo"],
      body: "return { tem: prazo !== null };",
      input: {},
    });

    expect(outcome).toEqual({ ok: true, output: { tem: false } });
  });

  it.each([
    "window",
    "document",
    "self",
    "fetch",
    "XMLHttpRequest",
    "WebSocket",
    "indexedDB",
    "localStorage",
    "navigator",
    "setTimeout",
    "process",
    "require",
  ])("não deixa o código ver %s", async (name) => {
    expect(await run(`return { existe: typeof ${name} };`)).toEqual({
      ok: true,
      output: { existe: "undefined" },
    });
  });

  it("não deixa o corpo fechar a função e escapar dela", async () => {
    expect(await errorOf("return {}; } globalThis.x = 1; {")).toContain("Erro no código");
  });

  it("recusa um resultado grande demais", async () => {
    expect(await errorOf('return { texto: "a".repeat(200000) };')).toContain("dados demais");
  });

  it("não leva nada de uma execução para a outra", async () => {
    await run("globalThis.guardado = 1; return {};");

    expect(await run("return { tipo: typeof guardado };")).toEqual({
      ok: true,
      output: { tipo: "undefined" },
    });
  });

  it("interrompe o código que não termina", async () => {
    const outcome = await run("while (true) {}");

    expect(outcome).toMatchObject({ ok: false, reason: "script-timeout" });
  });

  it("encerra o que não se interrompe sozinho, e o próximo script roda", async () => {
    const outcome = await run(
      "const lista = Array.from({ length: 900000 }, (_, i) => -i); for (;;) lista.sort();",
    );

    expect(outcome).toMatchObject({ ok: false });
    expect(await run("return { ok: 1 };")).toEqual({ ok: true, output: { ok: 1 } });
  });

  it("não deixa o código gastar memória sem limite", async () => {
    const outcome = await run("const lista = []; for (;;) lista.push(new Array(100000).fill(1));");

    expect(outcome.ok).toBe(false);
  });

  it("explica o nome que não existe", async () => {
    expect(await errorOf("return { total };")).toBe(
      "“total” não existe aqui. Use os nomes que a função recebe.",
    );
  });

  it("pede o return quando não há nenhum", async () => {
    expect(await errorOf("")).toBe(
      "Falta o return. Devolva um objeto, com os campos entre chaves, como return { titulo };",
    );
  });

  it.each(['return "texto";', "return 5;", "return [1];", "return { toJSON: () => 5 };"])(
    "diz que o return precisa ser um objeto quando o código é “%s”",
    async (body) => {
      expect(await errorOf(body)).toBe(
        "O return precisa ser um objeto, com os campos entre chaves, como return { titulo };",
      );
    },
  );

  it("entende “return null;” como parar o caminho", async () => {
    const outcome = await sandbox.run({ argumentNames: [], body: "return null;", input: {} });

    expect(outcome).toEqual({ ok: true, output: null });
  });
});
