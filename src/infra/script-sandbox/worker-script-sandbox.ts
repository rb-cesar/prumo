import type { ScriptOutcome, ScriptRequest, ScriptSandbox } from "trama-engine";
import { SCRIPT_TIME_LIMIT, TIMEOUT } from "./quickjs-script";
import type { ScriptWorkerMessage } from "./script.worker";

/** Um pouco além do limite de dentro: só age quando o QuickJS não consegue se interromper. */
const HARD_TIME_LIMIT = SCRIPT_TIME_LIMIT + 500;

const UNAVAILABLE: ScriptOutcome = {
  ok: false,
  reason: "script-error",
  detail: "O código não pôde rodar neste aparelho.",
};

/**
 * Roda os scripts fora da tela, num Web Worker: um código preso não trava o app, e o que não se
 * interrompe sozinho (uma ordenação enorme, por exemplo) é encerrado junto com o trabalhador.
 */
export class WorkerScriptSandbox implements ScriptSandbox {
  private worker: Promise<Worker> | null = null;
  private lastRun: Promise<unknown> = Promise.resolve();

  /** Um pedido por vez: o próximo espera o anterior terminar. */
  run(request: ScriptRequest): Promise<ScriptOutcome> {
    const outcome = this.lastRun.then(() => this.runNow(request));
    this.lastRun = outcome;
    return outcome;
  }

  private async runNow(request: ScriptRequest): Promise<ScriptOutcome> {
    try {
      this.worker ??= this.start();
      const worker = await this.worker;
      const outcome = await this.ask(worker, request);
      if (outcome !== null) return outcome;
      worker.terminate();
      this.worker = null;
      return TIMEOUT;
    } catch (error) {
      console.error(error);
      this.worker = null;
      return UNAVAILABLE;
    }
  }

  private start(): Promise<Worker> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL("./script.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = () => resolve(worker);
      worker.onerror = (event) => reject(new Error(event.message));
    });
  }

  /** `null` se o tempo acabou sem resposta. */
  private ask(worker: Worker, request: ScriptRequest): Promise<ScriptOutcome | null> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), HARD_TIME_LIMIT);
      worker.onmessage = ({ data }: MessageEvent<ScriptWorkerMessage>) => {
        if (data === "ready") return;
        clearTimeout(timer);
        resolve(data);
      };
      worker.postMessage(request);
    });
  }
}
