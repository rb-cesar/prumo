import type { InterruptHandler, QuickJSContext, QuickJSWASMModule } from "quickjs-emscripten-core";
import { shouldInterruptAfterDeadline } from "quickjs-emscripten-core";
import type { ScriptOutcome, ScriptRequest } from "trama-engine";
import { flowDataSchema } from "trama-engine";

/** Quanto o código da pessoa pode rodar. */
export const SCRIPT_TIME_LIMIT = 1000;
const MEMORY_LIMIT_IN_BYTES = 16 * 1024 * 1024;
const STACK_LIMIT_IN_BYTES = 256 * 1024;
/** O que sai do script fica guardado no histórico: precisa ser pequeno. */
const OUTPUT_LIMIT_IN_CHARACTERS = 100_000;

export const TIMEOUT: ScriptOutcome = {
  ok: false,
  reason: "script-timeout",
  detail: "Demorou demais e foi interrompido.",
};

const EXAMPLE = "os campos entre chaves, como return { titulo };";
const MISSING_RETURN = `Falta o return. Devolva um objeto, com ${EXAMPLE}`;
const NOT_AN_OBJECT = `O return precisa ser um objeto, com ${EXAMPLE}`;

const errorOf = (detail: string): ScriptOutcome => ({ ok: false, reason: "script-error", detail });

/**
 * Monta a função e a chama. `new Function` confere o corpo sozinho: uma chave a mais nele é erro de
 * código, não um jeito de sair da função. O que volta é sempre texto JSON.
 */
const PROGRAM = `(() => {
  const { argumentNames, body, input } = JSON.parse(REQUEST);
  const complete = Object.fromEntries(argumentNames.map((name) => [name, input[name] ?? null]));
  const signature = argumentNames.length === 0 ? "" : "{" + argumentNames.join(",") + "}";
  const tratar = new Function(signature, body + "\\n");
  const output = tratar(complete);
  if (output === null) return "null";
  if (output === undefined) return "undefined";
  const isObject = typeof output === "object" && !Array.isArray(output);
  return isObject ? JSON.stringify(output) : "other";
})()`;

function describeError(name: string, message: string): string {
  const unknownName = /^'?([\w$]+)'? is not defined$/.exec(message)?.[1];
  if (unknownName !== undefined) {
    return `“${unknownName}” não existe aqui. Use os nomes que a função recebe.`;
  }
  return `Erro no código: ${name === "SyntaxError" ? "escrita inválida, " : ""}${message}`;
}

function evaluate(context: QuickJSContext, request: ScriptRequest): ScriptOutcome {
  context
    .newString(JSON.stringify(request))
    .consume((handle) => context.setProp(context.global, "REQUEST", handle));
  const result = context.evalCode(PROGRAM);
  if (result.error) {
    const error: unknown = result.error.consume((handle) => context.dump(handle));
    const { name = "", message = String(error) } = (error ?? {}) as Partial<Error>;
    return name === "InternalError" && message === "interrupted"
      ? TIMEOUT
      : errorOf(describeError(name, message));
  }
  const text: unknown = result.value.consume((handle) => context.dump(handle));
  if (typeof text === "string" && text.length > OUTPUT_LIMIT_IN_CHARACTERS) {
    return errorOf("O script devolveu dados demais.");
  }
  // `null` é o código dizendo que o caminho para ali.
  if (text === "null") return { ok: true, output: null };
  if (text === "undefined") return errorOf(MISSING_RETURN);
  if (text === "other") return errorOf(NOT_AN_OBJECT);
  // Confere de novo do lado de cá: um `toJSON` no objeto pode ter virado outra coisa.
  const output = flowDataSchema.safeParse(typeof text === "string" ? JSON.parse(text) : null);
  if (!output.success) return errorOf(NOT_AN_OBJECT);
  return { ok: true, output: output.data };
}

/**
 * Roda o código da pessoa num JavaScript à parte (QuickJS), que nasce vazio a cada vez: lá dentro não
 * existe tela, rede, banco nem relógio de espera. Tem memória e tempo contados.
 */
export function runScript(
  quickJs: QuickJSWASMModule,
  request: ScriptRequest,
  shouldInterrupt: InterruptHandler = shouldInterruptAfterDeadline(Date.now() + SCRIPT_TIME_LIMIT),
): ScriptOutcome {
  const runtime = quickJs.newRuntime();
  try {
    runtime.setMemoryLimit(MEMORY_LIMIT_IN_BYTES);
    runtime.setMaxStackSize(STACK_LIMIT_IN_BYTES);
    runtime.setInterruptHandler(shouldInterrupt);
    const context = runtime.newContext();
    try {
      return evaluate(context, request);
    } finally {
      context.dispose();
    }
  } finally {
    runtime.dispose();
  }
}
