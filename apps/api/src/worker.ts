import { DurableObject } from "cloudflare:workers";
import variant from "@jitl/quickjs-wasmfile-release-sync";
import { routeAgentRequest } from "agents";
import { newQuickJSWASMModuleFromVariant, newVariant } from "quickjs-emscripten-core";
import wasmModule from "../node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm";
import { hasAccess } from "./agent/access.ts";
import { composeApi } from "./compose.ts";
import type { AiSettings } from "./infra/chat-engines/create-plan-drafter.ts";
import type { FetchLike } from "./infra/chat-engines/llama-server-engine.ts";
import {
  type TextModel,
  WorkersAiInterpreter,
} from "./infra/chat-engines/workers-ai-interpreter.ts";
import { connectDatabase } from "./infra/database/database.ts";
import { InlineScriptSandbox } from "./infra/script-sandbox/inline-script-sandbox.ts";
import { type SpeechModel, WorkersAiTranscriber } from "./infra/speech/workers-ai-transcriber.ts";
import { SystemClock } from "./infra/system-clock.ts";

/* A API no Cloudflare. A do PC é a de `main.ts`, sem a Yuna: ela só existe como Durable Object. */

export { Yuna } from "./agent/yuna.agent.ts";

/** De quanto em quanto tempo os fluxos olham o relógio. */
const FLOW_TICK_IN_MS = 60_000;

type Environment = {
  API: DurableObjectNamespace<PrumoApi>;
  HYPERDRIVE: { connectionString: string };
  AI: SpeechModel & TextModel;
  /** Quem entende o chat: `workers-ai` ou `tunnel` (o prumo-chat no PC). */
  CHAT_ENGINE?: string;
  TIME_ZONE: string;
  /** Segredos do Worker; sem os dois, a agenda fica indisponível. */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** O túnel até o llama-server do PC (Workers VPC). Sem ele, o chat usa só as regras. */
  LLAMA?: { fetch: FetchLike };
};

/** A primeira frase depois de um tempo parado espera o modelo voltar para a memória. */
const AI_TIMEOUT_IN_MS = 15_000;

function aiThroughTunnel({ LLAMA }: Environment): AiSettings | null {
  if (LLAMA === undefined) return null;
  return {
    // O túnel já sabe o destino; o endereço só completa o pedido.
    url: "http://localhost:8080",
    apiKey: null,
    timeoutInMs: AI_TIMEOUT_IN_MS,
    fetchFn: (url, init) => LLAMA.fetch(url, init),
  };
}

function chatEngines(environment: Environment) {
  if (environment.CHAT_ENGINE === "workers-ai") {
    return { ai: null, interpreter: new WorkersAiInterpreter(environment.AI) };
  }
  return { ai: aiThroughTunnel(environment), interpreter: null };
}

function googleOf({ GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET }: Environment) {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return null;
  return { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET };
}

/**
 * A API inteira mora num objeto só (Durable Object): a fila do motor de fluxos precisa ser uma só, e o
 * alarme dele faz o papel do relógio que no PC é o `setTimeout`.
 */
export class PrumoApi extends DurableObject<Environment> {
  private readonly api: ReturnType<typeof composeApi>;

  constructor(context: DurableObjectState, environment: Environment) {
    super(context, environment);
    this.api = composeApi({
      database: connectDatabase(environment.HYPERDRIVE.connectionString, {
        max: 5,
        idle_timeout: 20,
      }),
      clock: new SystemClock(environment.TIME_ZONE),
      ...chatEngines(environment),
      scripts: new InlineScriptSandbox(() =>
        newQuickJSWASMModuleFromVariant(newVariant(variant, { wasmModule })),
      ),
      transcriber: new WorkersAiTranscriber(environment.AI),
      google: googleOf(environment),
    });
  }

  override async fetch(request: Request): Promise<Response> {
    if ((await this.ctx.storage.getAlarm()) === null) await this.scheduleTick();
    return this.api.app.fetch(request);
  }

  /** Marca o próximo antes de trabalhar: uma falha não para o relógio. */
  override async alarm(): Promise<void> {
    await this.scheduleTick();
    await this.api.automationService.catchUp().catch((error) => console.error(error));
  }

  private scheduleTick(): Promise<void> {
    return this.ctx.storage.setAlarm(Date.now() + FLOW_TICK_IN_MS);
  }
}

/** O começo do endereço da conversa. Só ele chega à Yuna; o resto é da API. */
const YUNA_PATH = "/agents/yuna/";

function apiOf(environment: Environment) {
  return environment.API.get(environment.API.idFromName("prumo"));
}

/** Quem confere a chave é a API: o pedido vai para ela, como se fosse o `GET /access`. */
async function talkToYuna(request: Request, environment: Environment): Promise<Response> {
  const allowed = await hasAccess(request, async (key) => {
    const check = new Request(new URL("/access", request.url), {
      headers: { Authorization: `Bearer ${key}` },
    });
    return (await apiOf(environment).fetch(check)).ok;
  });
  if (!allowed) return Response.json({ reason: "invalid-access-key" }, { status: 401 });
  const answer = await routeAgentRequest(request, environment);
  return answer ?? Response.json({ reason: "route-not-found" }, { status: 404 });
}

export default {
  fetch(request: Request, environment: Environment): Promise<Response> {
    if (new URL(request.url).pathname.startsWith(YUNA_PATH)) {
      return talkToYuna(request, environment);
    }
    return apiOf(environment).fetch(request);
  },
};
