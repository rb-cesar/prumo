/*
 * A conversa com a Yuna e a memória dela. É um Durable Object próprio: guarda as mensagens, entrega o
 * pedido ao modelo e roda, pelo dispatch, as tools que ele escolher.
 */

import { AIChatAgent } from "@cloudflare/ai-chat";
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
} from "ai";
import { composeCore } from "../compose.ts";
import { connectDatabase } from "../infra/database/database.ts";
import { SystemClock } from "../infra/system-clock.ts";
import { cleanHistory, cleanReply } from "./clean-reply.ts";
import { dispatch } from "./dispatch.ts";
import { personaOf } from "./persona.ts";
import { createTools, type Tools } from "./tools.ts";

export type YunaEnvironment = {
  HYPERDRIVE: { connectionString: string };
  AI: unknown;
  TIME_ZONE: string;
};

/** O mesmo modelo do chat antigo (ADR 0015). */
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
/** Um pedido pode criar um milestone e as tarefas dele, um passo de cada vez. */
const MOST_STEPS = 8;
/** O que o modelo relê: conversa antiga custa e não ajuda. */
const REMEMBERED_MESSAGES = 20;

export class Yuna extends AIChatAgent<YunaEnvironment> {
  override maxPersistedMessages = 100;

  private core: ReturnType<typeof composeCore> | null = null;

  override async onChatMessage(
    _onFinish?: unknown,
    options?: { abortSignal?: AbortSignal },
  ): Promise<Response> {
    const clock = new SystemClock(this.env.TIME_ZONE);
    const recent = cleanHistory(this.messages.slice(-REMEMBERED_MESSAGES));
    const messages = await convertToModelMessages(recent);
    const tools = createTools(this.services(clock));
    const turn = this.messages.findLast((message) => message.role === "user")?.id ?? "";

    const result = streamText({
      model: this.model(),
      instructions: personaOf(clock.today()),
      messages: pruneMessages({ messages, reasoning: "all", emptyMessages: "remove" }),
      tools: this.toolSetOf(tools, turn),
      toolApproval: Object.fromEntries(
        Object.entries(tools)
          .filter(([, { needsApproval }]) => needsApproval)
          .map(([name]) => [name, "user-approval" as const]),
      ),
      stopWhen: isStepCount(MOST_STEPS),
      experimental_transform: cleanReply(),
      ...(options?.abortSignal && { abortSignal: options.abortSignal }),
    });
    return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) });
  }

  /** Separado para um teste poder trocar o modelo. */
  protected model(): LanguageModel {
    const ai = createAI({ binding: this.env.AI as never });
    // Sem "pensar": as tools são simples, e os tokens do raciocínio gastam o plano grátis.
    return ai(MODEL, { chatTemplateKwargs: { enable_thinking: false } });
  }

  private services(clock: SystemClock) {
    this.core ??= composeCore(
      connectDatabase(this.env.HYPERDRIVE.connectionString, { max: 2, idle_timeout: 20 }),
      clock,
    );
    return this.core;
  }

  private toolSetOf(tools: Tools, turn: string): ToolSet {
    return Object.fromEntries(
      Object.entries(tools).map(([name, { description, input }]) => [
        name,
        tool({
          description,
          inputSchema: input,
          execute: (values: unknown, { toolCallId }) =>
            dispatch(tools, { id: `${turn}:${toolCallId}`, name, input: values }),
        }),
      ]),
    );
  }
}
