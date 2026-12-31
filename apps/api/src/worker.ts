import { DurableObject } from "cloudflare:workers";
import variant from "@jitl/quickjs-wasmfile-release-sync";
import { YUNA_CONVERSATION } from "@prumo/shared/schemas/chat-notice.schema";
import { getAgentByName, routeAgentRequest } from "agents";
import { newQuickJSWASMModuleFromVariant, newVariant } from "quickjs-emscripten-core";
import wasmModule from "../node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm";
import { hasAccess } from "./agent/access.ts";
import type { Yuna as YunaAgent } from "./agent/yuna.agent.ts";
import { composeApi, googleOf } from "./compose.ts";
import type { AiSettings } from "./infra/chat-engines/create-plan-drafter.ts";
import type { FetchLike } from "./infra/chat-engines/llama-server-engine.ts";
import {
  type TextModel,
  WorkersAiInterpreter,
} from "./infra/chat-engines/workers-ai-interpreter.ts";
import { WorkersAiMailSummarizer } from "./infra/chat-engines/workers-ai-mail-summarizer.ts";
import { connectDatabase } from "./infra/database/database.ts";
import { InlineScriptSandbox } from "./infra/script-sandbox/inline-script-sandbox.ts";
import { type SpeechModel, WorkersAiTranscriber } from "./infra/speech/workers-ai-transcriber.ts";
import { SystemClock } from "./infra/system-clock.ts";
import type { ChatInbox } from "./services/news.service.ts";

/* A API no Cloudflare. A do PC é a de `main.ts`, sem a Yuna: ela só existe como Durable Object. */

export { Yuna } from "./agent/yuna.agent.ts";

type Environment = {
  API: DurableObjectNamespace<PrumoApi>;
  HYPERDRIVE: { connectionString: string };
  AI: SpeechModel & TextModel;
  Yuna: unknown;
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

/** A conversa da Yuna, por onde os avisos chegam. */
function chatOf({ Yuna }: Environment): ChatInbox {
  return {
    post: async (items) => {
      const agent = await getAgentByName(Yuna as never, YUNA_CONVERSATION);
      await (agent as unknown as Pick<YunaAgent, "post">).post(items);
    },
  };
}

/**
 * A API inteira mora num objeto só (Durable Object): a fila do motor de fluxos precisa ser uma só, e o
 * alarme dele acorda nos horários da rotina e na hora marcada das tarefas.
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
      summarizer: new WorkersAiMailSummarizer(environment.AI),
      inbox: chatOf(environment),
    });
  }

  override async fetch(request: Request): Promise<Response> {
    const response = await this.api.app.fetch(request);
    // Depois de uma escrita, a hora de uma tarefa ou da rotina pode ter mudado.
    if (request.method !== "GET" || (await this.ctx.storage.getAlarm()) === null) {
      // Sem esperar: a resposta não depende disso.
      void this.scheduleNext();
    }
    return response;
  }

  /** Marca o próximo antes de trabalhar: uma falha não para o relógio. */
  override async alarm(): Promise<void> {
    await this.scheduleNext();
    await this.api.routineService.runIfDue().catch((error) => console.error(error));
    await this.api.newsService.publishPending().catch((error) => console.error(error));
    // A rotina traz mudanças da agenda: a hora de uma tarefa pode ser outra.
    await this.scheduleNext();
  }

  /** A Yuna grava tarefas por fora da API: é por aqui que os fluxos ficam sabendo. */
  async reactToTasks(): Promise<void> {
    await this.api.automationService.reactToTasks();
    // Quem chamou está no meio de uma resposta: o aviso não pode fazê-la esperar.
    void this.api.newsService.publishPending().catch((error) => console.error(error));
    void this.scheduleNext();
  }

  /** O relógio acorda no que vier primeiro: um horário da rotina ou a hora de uma tarefa. */
  private async scheduleNext(): Promise<void> {
    try {
      const times = await Promise.all([
        this.api.routineService.nextRunAt(),
        this.api.newsService.nextTimeAt(),
      ]);
      const [next] = times.flatMap((time) => (time ? [time.getTime()] : [])).sort((a, b) => a - b);
      if (next !== undefined) await this.ctx.storage.setAlarm(next);
    } catch (error) {
      console.error(error);
    }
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
