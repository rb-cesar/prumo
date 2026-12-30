import { describeFullDate } from "@prumo/shared/helpers/day-labels";
import type { ChatMode, ChatUnderstanding } from "@prumo/shared/schemas/chat.schema";
import { interpreterAnswerSchema, readInterpreterAnswer } from "./interpreter-answer.ts";
import { INTERPRETER_INSTRUCTIONS } from "./interpreter-instructions.ts";
import type { PhraseInterpreter, PhraseToInterpret } from "./phrase-interpreter.ts";

/** Cabe no plano grátis. A conta por frase sai no registro do Worker. */
export const MODEL = "@cf/google/gemma-4-26b-a4b-it";

const LONGEST_ANSWER_TOKENS = 600;

const SCREEN_LINES: Record<ChatMode, string> = {
  create: "",
  find: "A pessoa escolheu a tela Pesquisar: use find.\n",
  edit: "A pessoa escolheu a tela Editar: use update.\n",
  delete: "A pessoa escolheu a tela Excluir: use delete.\n",
};

const envelopeLine = (names: string[]) =>
  names.length === 0 ? "" : `Envelopes: ${names.join(", ")}.\n`;

/** A parte do Workers AI que se usa aqui. */
export type TextModel = {
  run(model: typeof MODEL, input: Record<string, unknown>): Promise<unknown>;
};

type Completion = {
  choices?: Array<{ message?: { content?: unknown } }>;
  response?: unknown;
  usage?: { neurons?: number };
};

export class WorkersAiInterpreter implements PhraseInterpreter {
  private readonly ai: TextModel;
  private readonly timeoutInMs: number;

  constructor(ai: TextModel, timeoutInMs = 12_000) {
    this.ai = ai;
    this.timeoutInMs = timeoutInMs;
  }

  async interpret(request: PhraseToInterpret): Promise<ChatUnderstanding | null> {
    const { phrase, mode, today, envelopeNames } = request;
    const completion = (await this.inTime(
      this.ai.run(MODEL, {
        messages: [
          { role: "system", content: INTERPRETER_INSTRUCTIONS },
          {
            role: "user",
            content: `Hoje é ${describeFullDate(today)}.\n${envelopeLine(envelopeNames)}${SCREEN_LINES[mode]}${phrase}`,
          },
        ],
        temperature: 0,
        max_tokens: LONGEST_ANSWER_TOKENS,
        chat_template_kwargs: { enable_thinking: false },
        response_format: {
          type: "json_schema",
          json_schema: interpreterAnswerSchema(envelopeNames),
        },
      }),
    )) as Completion;
    console.log(`Workers AI: ${completion.usage?.neurons ?? "?"} neurons.`);
    const content = completion.choices?.[0]?.message?.content ?? completion.response;
    const text = typeof content === "string" ? content : JSON.stringify(content);
    return readInterpreterAnswer({ text, mode, today, envelopeNames });
  }

  /** A chamada ao Workers AI não aceita ser cancelada: passado o prazo, só se deixa de esperar. */
  private async inTime<T>(work: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error("A IA demorou demais.")), this.timeoutInMs);
    });
    try {
      return await Promise.race([work, late]);
    } finally {
      clearTimeout(timer);
    }
  }
}
