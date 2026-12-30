/* Porta: rodar o script isolado. */

import type { FlowData } from "../model/data.ts";

export type ScriptRequest = {
  /** Os nomes que a função recebe, na ordem em que aparecem. */
  argumentNames: readonly string[];
  /** O corpo da função. */
  body: string;
  input: FlowData;
};

export type ScriptOutcome =
  /** `output` é `null` quando o código devolve `null`: o caminho para ali, sem erro. */
  | { ok: true; output: FlowData | null }
  | { ok: false; reason: "script-error" | "script-timeout"; detail: string };

/** Roda o código da pessoa isolado: sem tela, sem rede, sem os dados do app, com tempo contado. */
export type ScriptSandbox = { run(request: ScriptRequest): Promise<ScriptOutcome> };
