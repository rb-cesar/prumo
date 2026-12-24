import type { InterruptHandler, QuickJSWASMModule } from "quickjs-emscripten-core";
import type { ScriptOutcome, ScriptRequest, ScriptSandbox } from "trama-engine";
import { runScript } from "./quickjs-script.ts";

/**
 * Quantas vezes o QuickJS pode perguntar se continua: cada pergunta vale uns 10 mil passos. O relógio
 * não serve no Cloudflare, onde ele não anda enquanto o código roda.
 */
export const INTERRUPT_CHECKS_LIMIT = 10_000;

const stopAfter = (limit: number): InterruptHandler => {
  let checks = 0;
  return () => ++checks > limit;
};

/** Roda o script na própria execução, onde não há threads: é o caso do Cloudflare. */
export class InlineScriptSandbox implements ScriptSandbox {
  private readonly load: () => Promise<QuickJSWASMModule>;
  private quickJs: Promise<QuickJSWASMModule> | null = null;

  constructor(load: () => Promise<QuickJSWASMModule>) {
    this.load = load;
  }

  async run(request: ScriptRequest): Promise<ScriptOutcome> {
    this.quickJs ??= this.load();
    try {
      return runScript(await this.quickJs, request, stopAfter(INTERRUPT_CHECKS_LIMIT));
    } catch (error) {
      console.error(error);
      this.quickJs = null;
      return { ok: false, reason: "script-error", detail: "O código não pôde rodar agora." };
    }
  }
}
