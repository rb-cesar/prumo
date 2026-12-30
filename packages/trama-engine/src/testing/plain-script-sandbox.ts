import type { ScriptOutcome, ScriptRequest, ScriptSandbox } from "../ports/script-sandbox.ts";

/** Roda o script sem isolamento nenhum. Só para os testes do pacote, com código escrito neles. */
export class PlainScriptSandbox implements ScriptSandbox {
  async run({ argumentNames, body, input }: ScriptRequest): Promise<ScriptOutcome> {
    try {
      const output = new Function(`{${argumentNames.join(",")}}`, body)(input);
      if (output === undefined) return { ok: false, reason: "script-error", detail: "sem return" };
      const isObject = typeof output === "object" && !Array.isArray(output);
      if (!isObject) return { ok: false, reason: "script-error", detail: "não é um objeto" };
      return { ok: true, output };
    } catch (error) {
      return { ok: false, reason: "script-error", detail: String(error) };
    }
  }
}
