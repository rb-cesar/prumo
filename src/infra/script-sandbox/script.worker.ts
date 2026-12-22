import variant from "@jitl/quickjs-wasmfile-release-sync";
import wasmUrl from "@jitl/quickjs-wasmfile-release-sync/wasm?url";
import { newQuickJSWASMModuleFromVariant, newVariant } from "quickjs-emscripten-core";
import type { ScriptOutcome, ScriptRequest } from "trama-engine";
import { runScript } from "./quickjs-script";

/** O que o trabalhador manda: primeiro que está pronto, depois um resultado por pedido. */
export type ScriptWorkerMessage = "ready" | ScriptOutcome;

const quickJsReady = newQuickJSWASMModuleFromVariant(
  newVariant(variant, { wasmLocation: wasmUrl }),
);

const send = (message: ScriptWorkerMessage) => self.postMessage(message);

self.onmessage = async (event: MessageEvent<ScriptRequest>) => {
  send(runScript(await quickJsReady, event.data));
};

void quickJsReady.then(() => send("ready"));
