import { parentPort } from "node:worker_threads";
import variant from "@jitl/quickjs-wasmfile-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";
import type { ScriptRequest } from "trama-engine";
import { runScript } from "./quickjs-script.ts";

/* Roda numa thread à parte: um resultado por pedido. */

const quickJsReady = newQuickJSWASMModuleFromVariant(variant);

parentPort?.on("message", async (request: ScriptRequest) => {
  parentPort?.postMessage(runScript(await quickJsReady, request));
});

void quickJsReady.then(() => parentPort?.postMessage("ready"));
