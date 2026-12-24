import variant from "@jitl/quickjs-wasmfile-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";
import { describe, expect, it } from "vitest";
import { InlineScriptSandbox } from "./inline-script-sandbox.ts";

const sandbox = new InlineScriptSandbox(() => newQuickJSWASMModuleFromVariant(variant));
const run = (body: string) => sandbox.run({ argumentNames: [], body, input: {} });

describe("InlineScriptSandbox", () => {
  it("devolve o que a função retorna", async () => {
    expect(await run("return { soma: 1 + 1 };")).toEqual({ ok: true, output: { soma: 2 } });
  });

  it("interrompe o código que não termina sem depender do relógio", async () => {
    expect(await run("while (true) {}")).toMatchObject({ ok: false, reason: "script-timeout" });
  });
});
