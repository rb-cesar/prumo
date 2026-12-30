/* O mínimo do ambiente do Cloudflare que `worker.ts` usa, sem trazer os tipos globais dele. */

declare module "cloudflare:workers" {
  export class DurableObject<Environment = unknown> {
    protected ctx: DurableObjectState;
    protected env: Environment;
    constructor(context: DurableObjectState, environment: Environment);
    fetch?(request: Request): Promise<Response>;
    alarm?(): Promise<void>;
  }
}

declare module "*.wasm" {
  const wasmModule: WebAssembly.Module;
  export default wasmModule;
}

interface DurableObjectState {
  storage: {
    getAlarm(): Promise<number | null>;
    setAlarm(time: number): Promise<void>;
  };
}

interface DurableObjectNamespace<Methods = unknown> {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> } & Methods;
}
