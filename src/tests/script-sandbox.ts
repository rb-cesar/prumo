/* O isolamento dos scripts nos testes: o mesmo QuickJS do app, sem o Web Worker, que o jsdom não tem. */

import variant from "@jitl/quickjs-wasmfile-release-sync";
import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from "quickjs-emscripten-core";
import type { ScriptOutcome, ScriptRequest, ScriptSandbox } from "trama-engine";
import { runScript } from "@/infra/script-sandbox/quickjs-script";

let quickJs: Promise<QuickJSWASMModule> | null = null;

export class TestScriptSandbox implements ScriptSandbox {
  async run(request: ScriptRequest): Promise<ScriptOutcome> {
    quickJs ??= newQuickJSWASMModuleFromVariant(variant);
    return runScript(await quickJs, request);
  }
}
