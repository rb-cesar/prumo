import { once } from "node:events";
import { Worker } from "node:worker_threads";
import { SerialQueue } from "@prumo/shared/helpers/serial-queue";
import type { ScriptOutcome, ScriptRequest, ScriptSandbox } from "trama-engine";
import { SCRIPT_TIME_LIMIT, TIMEOUT } from "./quickjs-script.ts";

/** Um pouco além do limite de dentro: só age quando o QuickJS não consegue se interromper. */
const HARD_TIME_LIMIT = SCRIPT_TIME_LIMIT + 500;

const UNAVAILABLE: ScriptOutcome = {
  ok: false,
  reason: "script-error",
  detail: "O código não pôde rodar agora.",
};

/**
 * Roda os scripts numa thread à parte: um código preso não trava a API, e o que não se interrompe
 * sozinho (uma ordenação enorme, por exemplo) é encerrado junto com a thread.
 */
export class WorkerScriptSandbox implements ScriptSandbox {
  private readonly queue = new SerialQueue();
  private worker: Worker | null = null;

  /** Um pedido por vez: o próximo espera o anterior terminar. */
  run(request: ScriptRequest): Promise<ScriptOutcome> {
    return this.queue.add(async () => {
      try {
        this.worker ??= await this.start();
        const outcome = await this.ask(this.worker, request);
        if (outcome !== null) return outcome;
        this.discard();
        return TIMEOUT;
      } catch (error) {
        console.error(error);
        this.discard();
        return UNAVAILABLE;
      }
    });
  }

  private discard(): void {
    void this.worker?.terminate();
    this.worker = null;
  }

  /** A thread nasce sem as variáveis de ambiente, onde fica a senha do banco. */
  private async start(): Promise<Worker> {
    const worker = new Worker(new URL("./script.worker.ts", import.meta.url), { env: {} });
    await once(worker, "message");
    // Uma thread parada à espera de pedidos não segura a API na hora de desligar.
    worker.unref();
    return worker;
  }

  /** `null` se o tempo acabou sem resposta. */
  private async ask(worker: Worker, request: ScriptRequest): Promise<ScriptOutcome | null> {
    const deadline = new AbortController();
    const timer = setTimeout(() => deadline.abort(), HARD_TIME_LIMIT);
    try {
      const answer = once(worker, "message", { signal: deadline.signal });
      worker.postMessage(request);
      const [outcome] = await answer;
      return outcome;
    } catch (error) {
      if (deadline.signal.aborted) return null;
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
