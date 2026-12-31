/*
 * A conversa com a Yuna e a memória dela. É um Durable Object próprio: guarda as mensagens, entrega o
 * pedido ao modelo e roda, pelo dispatch, as tools que ele escolher. O chat guarda só o dia atual; os
 * anteriores ficam no `DayStore`.
 */

import { AIChatAgent } from "@cloudflare/ai-chat";
import type {
  ChatDayResponse,
  ChatDaysResponse,
  TurnChatDayResponse,
} from "@prumo/shared/schemas/chat-day.schema";
import {
  deviceSchema,
  type NoticeItem,
  type NoticeTasks,
} from "@prumo/shared/schemas/chat-notice.schema";
import { createAI } from "agents/models/ai-sdk";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  type LanguageModel,
  pruneMessages,
  streamText,
  type ToolSet,
  tool,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import type { ReactionName } from "yuna-character";
import { composeConnections, composeCore, composeServices, googleOf } from "../compose.ts";
import { connectDatabase } from "../infra/database/database.ts";
import { FcmPushSender } from "../infra/push/fcm-push-sender.ts";
import type { PushSender } from "../infra/push/push-sender.ts";
import { SystemClock } from "../infra/system-clock.ts";
import { DirectActionService } from "../services/direct-action.service.ts";
import { PlanBuilderService } from "../services/plan-builder.service.ts";
import type { ProfileService } from "../services/profile.service.ts";
import type { PrumoApi } from "../worker.ts";
import { AnnouncedStore } from "./announced-store.ts";
import { announceReactions, cleanHistory, cleanReply } from "./clean-reply.ts";
import { dayOf, isDayOver, previewOf, type Stamps } from "./day-rule.ts";
import { DayStore } from "./day-store.ts";
import { DeviceStore } from "./device-store.ts";
import { dispatch } from "./dispatch.ts";
import { instructionsOf, momentOf } from "./instructions.ts";
import { noticeMessageOf, phoneAlertOf } from "./notice.ts";
import { planWriterOf } from "./plan-writer.ts";
import { createTools, type ToolServices, type Tools } from "./tools.ts";

export type YunaEnvironment = {
  HYPERDRIVE: { connectionString: string };
  AI: unknown;
  TIME_ZONE: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Segredo do Worker: o arquivo de chave do Firebase. Sem ele, os avisos ficam só na conversa. */
  FCM_SERVICE_ACCOUNT?: string;
  /** O objeto da API, onde mora o motor de fluxos; os testes rodam sem. */
  API?: DurableObjectNamespace<Pick<PrumoApi, "reactToTasks">>;
};

type CoreServices = Omit<ToolServices, "writePlan"> & { profileService: ProfileService };

/** O mesmo modelo do chat antigo (ADR 0015). */
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
/** Um pedido pode criar um milestone e as tarefas dele, um passo de cada vez. */
const MOST_STEPS = 8;
/** O que o modelo relê: conversa antiga custa e não ajuda. */
const REMEMBERED_MESSAGES = 20;

/** Sempre, ou só quando o pedido é dos que esperam o ok. */
const approvalOf = (needs: Tools[string]["needsApproval"]) =>
  typeof needs === "function"
    ? (input: unknown) => (needs(input as never) ? "user-approval" : "not-applicable")
    : ("user-approval" as const);

export class Yuna extends AIChatAgent<YunaEnvironment> {
  private core: CoreServices | null = null;

  private readonly days: DayStore;
  private readonly announced: AnnouncedStore;
  private readonly devices: DeviceStore;
  private push: PushSender | null = null;

  constructor(context: DurableObjectState, environment: YunaEnvironment) {
    super(context, environment);
    this.days = new DayStore(this.sql.bind(this));
    this.announced = new AnnouncedStore(this.sql.bind(this));
    this.devices = new DeviceStore(this.sql.bind(this));
    // A biblioteca responde o `get-messages` sozinha: o dia vira antes de ela ser chamada.
    const serve = this.onRequest.bind(this);
    this.onRequest = async (request) =>
      (await this.aboutDevices(request)) ?? (await this.aboutDays(request)) ?? serve(request);
  }

  /**
   * Quando um aparelho manda a lista inteira de volta, o que já é de um dia guardado fica de fora. No
   * pedido de resposta a biblioteca grava por outro caminho: quem limpa lá é o `dropArchived`.
   */
  override persistMessages(
    ...[messages, ...rest]: Parameters<AIChatAgent<YunaEnvironment>["persistMessages"]>
  ) {
    return super.persistMessages(
      messages.filter((message) => !this.days.has(message.id)),
      ...rest,
    );
  }

  override async onChatMessage(
    _onFinish?: unknown,
    options?: { abortSignal?: AbortSignal },
  ): Promise<Response> {
    await this.dropArchived();
    const clock = new SystemClock(this.env.TIME_ZONE);
    const recent = cleanHistory(this.messages.slice(-REMEMBERED_MESSAGES));
    // A caixa de tarefas de um aviso chega à IA como os nomes delas.
    const messages = await convertToModelMessages(recent, {
      convertDataPart: (part) => {
        if (part.type !== "data-tasks") return undefined;
        const { tasks } = part.data as NoticeTasks;
        return { type: "text", text: tasks.map(({ title }) => title).join(", ") };
      },
    });
    const writePlan = planWriterOf(this.model(), this.messages, momentOf(clock));
    const services = this.services(clock);
    const tools = createTools({ ...services, writePlan });
    const turn = this.messages.findLast((message) => message.role === "user")?.id ?? "";

    const reactions: ReactionName[] = [];
    const result = streamText({
      model: this.model(),
      instructions: instructionsOf(clock, await services.profileService.read()),
      messages: pruneMessages({ messages, reasoning: "all", emptyMessages: "remove" }),
      tools: this.toolSetOf(tools, turn),
      toolApproval: Object.fromEntries(
        Object.entries(tools)
          .filter(([, { needsApproval }]) => needsApproval)
          .map(([name, { needsApproval }]) => [name, approvalOf(needsApproval)]),
      ),
      stopWhen: isStepCount(MOST_STEPS),
      experimental_transform: cleanReply((reaction) => reactions.push(reaction)),
      ...(options?.abortSignal && { abortSignal: options.abortSignal }),
    });
    const stream = toUIMessageStream({ stream: result.stream });
    return createUIMessageStreamResponse({
      stream: stream.pipeThrough(announceReactions(reactions)),
    });
  }

  /** Põe na conversa o que ainda não foi avisado, sem chamar a IA. */
  async post(items: readonly NoticeItem[]): Promise<void> {
    await this.waitUntilStable({ timeout: 60_000 });
    await this.closeDayIfOver();
    const fresh = items.filter(({ key }) => !this.announced.has(key));
    if (fresh.length === 0) return;
    const message = noticeMessageOf(fresh, `notice:${crypto.randomUUID()}`);
    await this.persistMessages([...this.messages, message]);
    for (const { key } of fresh) this.announced.add(key);
    // A mensagem já está na conversa: uma falha na notificação não a repete.
    await this.ring(fresh).catch((error) => console.error(error));
  }

  /** Toca o celular com o que acabou de entrar na conversa. Com o app aberto, o Android não mostra. */
  private async ring(items: readonly NoticeItem[]): Promise<void> {
    const sender = this.pushSender();
    const alert = phoneAlertOf(items);
    if (sender === null || alert === null) return;
    for (const token of this.devices.list()) {
      if ((await sender.send(token, alert)) === "unknown-device") this.devices.remove(token);
    }
  }

  /** `POST devices`: o app instalado diz para onde mandar as notificações. */
  private async aboutDevices(request: Request): Promise<Response | null> {
    const { pathname } = new URL(request.url);
    if (!pathname.endsWith("/devices") || request.method !== "POST") return null;
    const device = deviceSchema.safeParse(await request.json().catch(() => null));
    if (!device.success) return Response.json({ reason: "invalid-device" }, { status: 400 });
    this.devices.add(device.data.token);
    return new Response(null, { status: 204 });
  }

  /** `null`: falta a chave do Firebase. */
  private pushSender(): PushSender | null {
    const account = this.env.FCM_SERVICE_ACCOUNT;
    if (!account) return null;
    this.push ??= new FcmPushSender(JSON.parse(account));
    return this.push;
  }

  /**
   * Os endereços dos dias: `days` (a lista), `days/AAAA-MM-DD` (um dia) e `today` (vira o dia, se for a
   * hora). `null` para o que é da biblioteca.
   */
  private async aboutDays(request: Request): Promise<Response | null> {
    const { pathname } = new URL(request.url);
    if (pathname.endsWith("/get-messages")) {
      await this.closeDayIfOver();
      return null;
    }
    if (pathname.endsWith("/today") && request.method === "POST") {
      await this.closeDayIfOver();
      const isChatEmpty = this.stamps() === null;
      return Response.json({ isChatEmpty } satisfies TurnChatDayResponse);
    }
    if (pathname.endsWith("/days")) {
      return Response.json({ days: this.listDays() } satisfies ChatDaysResponse);
    }
    const day = /\/days\/(\d{4}-\d{2}-\d{2})$/.exec(pathname)?.[1];
    if (day === undefined) return null;
    const current = this.currentDay() === day ? this.messages : [];
    // Os dias antigos podem ter marcas de antes de a limpeza existir.
    const messages = cleanHistory([...this.days.messagesOf(day), ...current]);
    return Response.json({ messages } satisfies ChatDayResponse);
  }

  /** O dia atual primeiro, depois os guardados. */
  private listDays() {
    const today = this.currentDay();
    const past = this.days.list().map((day) => ({ ...day, isCurrent: false }));
    if (today === null) return past;
    const current = { day: today, preview: previewOf(this.messages), isCurrent: true };
    return [current, ...past.filter(({ day }) => day !== today)];
  }

  private currentDay(): string | null {
    const stamps = this.stamps();
    return stamps === null ? null : dayOf(stamps.startedAt, this.env.TIME_ZONE);
  }

  /** Lido da tabela de mensagens da biblioteca, que já anota a hora de cada uma. */
  private stamps(): Stamps | null {
    const [row] = this.sql<{ startedAt: number | null; lastAt: number | null }>`
      SELECT MIN(created_at) AS startedAt, MAX(created_at) AS lastAt FROM cf_agents_session_messages`;
    if (!row?.startedAt || !row.lastAt) return null;
    return { startedAt: row.startedAt, lastAt: row.lastAt };
  }

  /** Guarda a conversa do dia que acabou e deixa o chat vazio, avisando os aparelhos ligados. */
  private async closeDayIfOver(): Promise<boolean> {
    const stamps = this.stamps();
    const timeZone = this.env.TIME_ZONE;
    if (stamps === null || !isDayOver(stamps, Date.now(), timeZone)) return false;
    const messages: UIMessage[] = [...this.messages];
    this.days.save(dayOf(stamps.startedAt, timeZone), messages);
    this.resetTurnState();
    await this.sessions.session().clearMessages();
    this.messages = [];
    this.broadcast(JSON.stringify({ type: "cf_agent_chat_clear" }));
    return true;
  }

  /**
   * Um aparelho que ficou desligado na virada do dia manda o pedido com a conversa antiga junto. Ela já
   * está guardada: sai do chat de novo.
   */
  private async dropArchived(): Promise<void> {
    const archived = this.messages.filter((message) => this.days.has(message.id));
    if (archived.length === 0) return;
    await this.sessions.session().deleteMessages(archived.map((message) => message.id));
    const messages = this.messages.filter((message) => !archived.includes(message));
    this.messages = messages;
    this.broadcast(JSON.stringify({ type: "cf_agent_chat_messages", messages }));
  }

  /** Separado para um teste poder trocar o modelo. */
  protected model(): LanguageModel {
    const ai = createAI({ binding: this.env.AI as never });
    // Sem "pensar": as tools são simples, e os tokens do raciocínio gastam o plano grátis.
    return ai(MODEL, { chatTemplateKwargs: { enable_thinking: false } });
  }

  /** O que uma tool gravou vale na hora para os fluxos. Uma falha não estraga a resposta. */
  private async tellFlows(): Promise<void> {
    const api = this.env.API;
    if (api === undefined) return;
    await api
      .get(api.idFromName("prumo"))
      .reactToTasks()
      .catch((error) => console.error(error));
  }

  private services(clock: SystemClock): CoreServices {
    if (this.core !== null) return this.core;
    const database = connectDatabase(this.env.HYPERDRIVE.connectionString, {
      max: 2,
      idle_timeout: 20,
    });
    const connections = composeConnections(database, clock, googleOf(this.env));
    const { taskAgenda, ...outside } = composeServices(database, clock, connections);
    const core = composeCore(database, clock, taskAgenda);
    const planBuilder = new PlanBuilderService({ ...core, ...connections });
    const directActions = new DirectActionService(planBuilder, {
      ...outside,
      now: () => clock.now(),
      timeZone: clock.timeZone,
    });
    this.core = { ...core, planBuilder, directActions };
    return this.core;
  }

  private toolSetOf(tools: Tools, turn: string): ToolSet {
    return Object.fromEntries(
      Object.entries(tools).map(([name, { description, input }]) => [
        name,
        tool({
          description,
          inputSchema: input,
          execute: async (values: unknown, { toolCallId }) => {
            const id = `${turn}:${toolCallId}`;
            const result = await dispatch(tools, { id, name, input: values });
            await this.tellFlows();
            return result;
          },
        }),
      ]),
    );
  }
}
